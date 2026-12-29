import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { ApiEnv } from './env.js';
import type { JournalPhoto, PhotoStore, PhotoWrite } from './photo-store.js';
import { rpc } from './rpc.js';

const PHOTO_BUCKET = 'journal-photos';
const PHOTO_TYPE = 'image/jpeg';
const MOST_IMAGES_REMOVED_AT_ONCE = 1000;
const MISSING_IMAGE_STATUS = '404';

interface PhotoClaim {
  readonly storage_path: string;
  readonly uploaded: boolean;
  readonly photo: JournalPhoto;
}

function imagesIn(client: SupabaseClient) {
  return client.storage.from(PHOTO_BUCKET);
}

async function removeImages(client: SupabaseClient, paths: readonly string[]): Promise<void> {
  for (let start = 0; start < paths.length; start += MOST_IMAGES_REMOVED_AT_ONCE) {
    const batch = paths.slice(start, start + MOST_IMAGES_REMOVED_AT_ONCE);
    const { error } = await imagesIn(client).remove(batch);
    if (error !== null) throw error;
  }
}

function claimPhoto(
  client: SupabaseClient,
  personId: string,
  photo: PhotoWrite,
): Promise<PhotoClaim | null> {
  return rpc<PhotoClaim | null>(client, 'rebuild_claim_journal_photo', {
    p_person_id: personId,
    p_photo_id: photo.photoId,
    p_local_date: photo.localDate,
    p_task_id: photo.taskId,
  });
}

/** Stores the image of a claimed photo. A photo deleted while its image was on the way leaves no image behind. */
async function storeImage(
  client: SupabaseClient,
  owned: { readonly personId: string; readonly claim: PhotoClaim },
  jpeg: Buffer,
): Promise<JournalPhoto | null> {
  const { personId, claim } = owned;
  const { error } = await imagesIn(client).upload(claim.storage_path, jpeg, {
    contentType: PHOTO_TYPE,
    upsert: true,
  });
  if (error !== null) throw error;
  const stillClaimed = await rpc<boolean>(client, 'rebuild_journal_photo_uploaded', {
    p_person_id: personId,
    p_photo_id: claim.photo.id,
  });
  if (stillClaimed) return claim.photo;
  await removeImages(client, [claim.storage_path]);
  return null;
}

function photoPath(
  client: SupabaseClient,
  personId: string,
  photoId: string,
): Promise<string | null> {
  return rpc<string | null>(client, 'rebuild_journal_photo_path', {
    p_person_id: personId,
    p_photo_id: photoId,
  });
}

function isMissingImage(error: object): boolean {
  return 'statusCode' in error && error.statusCode === MISSING_IMAGE_STATUS;
}

async function downloadImage(client: SupabaseClient, path: string): Promise<Buffer | null> {
  const { data, error } = await imagesIn(client).download(path);
  if (error === null) return Buffer.from(await data.arrayBuffer());
  if (isMissingImage(error)) return null;
  throw error;
}

async function removePhoto(
  client: SupabaseClient,
  personId: string,
  photoId: string,
): Promise<boolean> {
  const path = await photoPath(client, personId, photoId);
  if (path === null) return false;
  await removeImages(client, [path]);
  await rpc(client, 'rebuild_delete_journal_photo', {
    p_person_id: personId,
    p_photo_id: photoId,
  });
  return true;
}

export function createSupabasePhotoStore(env: ApiEnv): PhotoStore {
  const client = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return {
    keep: async (personId, photo, jpeg) => {
      const claim = await claimPhoto(client, personId, photo);
      if (claim === null) return null;
      if (claim.uploaded) return claim.photo;
      return storeImage(client, { personId, claim }, jpeg);
    },
    list: (personId, localDate) =>
      rpc<readonly JournalPhoto[]>(client, 'rebuild_list_journal_photos', {
        p_person_id: personId,
        p_local_date: localDate,
      }),
    read: async (personId, photoId) => {
      const path = await photoPath(client, personId, photoId);
      return path === null ? null : downloadImage(client, path);
    },
    remove: (personId, photoId) => removePhoto(client, personId, photoId),
    removeEveryImage: async (personId) => {
      const paths = await rpc<readonly string[]>(client, 'rebuild_journal_photo_paths', {
        p_person_id: personId,
      });
      await removeImages(client, paths);
    },
  };
}
