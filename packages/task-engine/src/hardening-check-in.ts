const CHECK_IN_TEMPLATE_IDS: ReadonlySet<string> = new Set([
  'harden_off.check_in',
  'harden_off.check_in_bed',
  'harden_off.check_in_slid',
  'harden_off.check_in_slid_bed',
]);

const SLID_CHECK_IN_TEMPLATE_IDS: ReadonlySet<string> = new Set([
  'harden_off.check_in_slid',
  'harden_off.check_in_slid_bed',
]);

export function isHardeningCheckIn(templateId: string): boolean {
  return CHECK_IN_TEMPLATE_IDS.has(templateId);
}

export function hardeningCheckInOffersPlanted(templateId: string): boolean {
  return SLID_CHECK_IN_TEMPLATE_IDS.has(templateId);
}

export function hardeningCheckInTemplateId(slid: boolean, suffix: string): string {
  return `harden_off.check_in${slid ? '_slid' : ''}${suffix}`;
}
