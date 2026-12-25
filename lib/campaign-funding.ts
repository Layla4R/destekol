const SOMALIA_FOOD_BASKET_ID = '7f3e54da-4530-4936-89cf-8dcdeb36207a';
const fundedLabel: Record<string, string> = {
  ar: 'المبلغ المموّل',
  en: 'Funded',
  fr: 'Montant financé',
  tr: 'Finanse edilen tutar',
};

export function campaignFunding(id: string | undefined, donations: number, goal: number, locale: string) {
  if (id !== SOMALIA_FOOD_BASKET_ID) return null;

  // The association committed this funding directly, outside the donation gateway.
  const amount = 3000 + Math.max(0, donations);
  const percentage = goal > 0 ? Number(Math.min(100, (amount / goal) * 100).toFixed(2)) : 0;
  return { amount, percentage, label: fundedLabel[locale] ?? fundedLabel.en };
}
