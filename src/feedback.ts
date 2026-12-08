const formUrl: string = '';

export function feedbackUrl(pageUrl: string, cardId?: number): string | undefined {
 if (!formUrl || !/^https:\/\/tally\.so\/r\/[A-Za-z0-9]+\/?$/.test(formUrl)) return undefined;
 const form = new URL(formUrl);
 form.searchParams.set('page_id',pageUrl);
 if (cardId !== undefined) form.searchParams.set('card_id',String(cardId));
 return form.toString();
}
