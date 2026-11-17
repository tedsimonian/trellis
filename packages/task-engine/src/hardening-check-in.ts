type HardeningCheckInTemplateId = ReturnType<
  typeof hardeningCheckInTemplateId<'' | '_bed' | '_mixed' | '_mixed_bed'>
>;

const CHECK_IN_TEMPLATE_IDS: ReadonlySet<string> = new Set<HardeningCheckInTemplateId>([
  'harden_off.check_in',
  'harden_off.check_in_bed',
  'harden_off.check_in_mixed',
  'harden_off.check_in_mixed_bed',
  'harden_off.check_in_slid',
  'harden_off.check_in_slid_bed',
  'harden_off.check_in_slid_mixed',
  'harden_off.check_in_slid_mixed_bed',
]);

const SLID_CHECK_IN_TEMPLATE_IDS: ReadonlySet<string> = new Set<HardeningCheckInTemplateId>([
  'harden_off.check_in_slid',
  'harden_off.check_in_slid_bed',
  'harden_off.check_in_slid_mixed',
  'harden_off.check_in_slid_mixed_bed',
]);

export function isHardeningCheckIn(templateId: string): boolean {
  return CHECK_IN_TEMPLATE_IDS.has(templateId);
}

export function hardeningCheckInOffersPlanted(templateId: string): boolean {
  return SLID_CHECK_IN_TEMPLATE_IDS.has(templateId);
}

export type HardeningCheckInKind = 'plain' | 'slid';

export function hardeningCheckInTemplateId<const Suffix extends string>(
  kind: HardeningCheckInKind,
  suffix: Suffix,
) {
  return `harden_off.check_in${kind === 'slid' ? '_slid' : ''}${suffix}` as const;
}
