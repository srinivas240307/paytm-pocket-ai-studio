export const occupations = [
  "Student",
  "Salaried",
  "Delivery partner",
  "Self-employed",
  "Merchant",
  "Other",
];
export const incomes: Record<string, number> = {
  "Up to ₹15,000": 15000,
  "₹15,001 – ₹40,000": 25000,
  "₹40,001 – ₹1,00,000": 60000,
  "Above ₹1,00,000": 100000,
};
export const goals = [
  "Build an emergency fund",
  "Save for a purchase",
  "Control daily spending",
  "Plan bills",
];
export const languages = ["English", "हिंदी", "తెలుగు", "ಕನ್ನಡ"];
export type Profile = {
  dob?: string;
  city?: string;
  occupation?: string;
  income?: string;
  goal?: string;
  language?: string;
};
export const rewardPaise: Record<string, number> = {
  "25": 500,
  "50": 1000,
  "75": 1500,
  "100": 2000,
};

// Name, email and mobile are verified at sign-up; five fields are optional.
export function completion(p: Profile) {
  const filled = [p.dob, p.city, p.occupation, p.income, p.goal].filter(
    Boolean,
  );
  return Math.floor(((3 + filled.length) * 100) / 8);
}

export function insights(p: Profile, protectedPaise: number) {
  const out: string[] = [],
    income = p.income ? incomes[p.income] : 0,
    rupees = (x: number) => "₹" + x.toLocaleString("en-IN");
  if (p.goal === "Build an emergency fund")
    out.push(
      `Your protected pockets hold ${rupees(protectedPaise / 100)}. A common starting target is three months of essential costs.`,
    );
  else if (p.goal)
    out.push(
      `Goal: ${p.goal.toLowerCase()}. Give it its own pocket or a dated goal on Home.`,
    );
  if (income)
    out.push(
      `Setting aside 10% of about ${rupees(income)} would be ${rupees(income / 10)} a month.`,
    );
  if (p.occupation === "Delivery partner" || p.occupation === "Self-employed")
    out.push("With uneven income, fill the emergency pocket on stronger days.");
  if (p.occupation === "Student")
    out.push("Split each allowance into pockets on the day it arrives.");
  return out;
}
