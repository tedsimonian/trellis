export interface PhotoWrite {
  readonly photoId: string;
  readonly localDate: string;
  readonly taskId: string | null;
}

export interface JournalPhoto {
  readonly id: string;
  readonly local_date: string;
  readonly task_id: string | null;
  readonly taken_at: string;
}

export interface PhotoStore {
  /**
   * Keeps a photo under the id the phone gave it, so a phone may retry. A second call with the same
   * id keeps the first image and moves it to the page and task now named.
   *
   * @returns null when the photo or the task belongs to someone else, or the task is not on that
   * day's page.
   */
  keep(personId: string, photo: PhotoWrite, jpeg: Buffer): Promise<JournalPhoto | null>;
  /**
   * Lists the photos a person has stored, oldest page first.
   *
   * @param localDate - null asks for every page.
   */
  list(personId: string, localDate: string | null): Promise<readonly JournalPhoto[]>;
  /**
   * Reads one photo.
   *
   * @returns null when this person has no such photo.
   */
  read(personId: string, photoId: string): Promise<Buffer | null>;
  /**
   * Deletes one photo.
   *
   * @returns false when this person has no such photo.
   */
  remove(personId: string, photoId: string): Promise<boolean>;
  /** Removes the stored images of every photo a person has. Their rows go with the person. */
  removeEveryImage(personId: string): Promise<void>;
}
