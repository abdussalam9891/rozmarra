/** WhatsApp "share" link with a ready-to-send invite message. */
export function whatsAppInviteUrl(spaceName: string, code: string, origin: string): string {
  const text =
    `Rozmarra pe hamare ghar "${spaceName}" ka kharcha saath mein likhte hain.\n` +
    `1. Yeh link kholo: ${origin}/login\n` +
    `2. Login karo\n` +
    `3. Invite code daalo: ${code}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
