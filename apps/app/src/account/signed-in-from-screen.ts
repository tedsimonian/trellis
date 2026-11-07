let signedInFromScreen = false;

export function markSigningInFromScreen(): void {
  signedInFromScreen = true;
}

export function clearSigningInFromScreen(): void {
  signedInFromScreen = false;
}

export function takeSignedInFromScreen(): boolean {
  const was = signedInFromScreen;
  signedInFromScreen = false;
  return was;
}
