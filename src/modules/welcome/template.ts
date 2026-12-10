export interface WelcomeTemplateValues {
  userId: string;
  username: string;
  server: string;
  memberCount: number | string;
}

function safeText(value: string): string {
  return value.replace(/[@\r\n]/gu, ' ');
}

export function renderWelcomeTemplate(template: string, values: WelcomeTemplateValues, joining = true): string {
  const username = safeText(values.username);
  return template
    .replaceAll('{mention}', joining ? `<@${values.userId}>` : username)
    .replaceAll('{username}', username)
    .replaceAll('{server}', safeText(values.server))
    .replaceAll('{member_count}', String(values.memberCount));
}
