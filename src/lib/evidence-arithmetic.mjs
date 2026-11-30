// Common accounting primitives. Present values must be compared as supplied;
// only undiscounted dated flows may be discounted with their declared basis.
export const discountValue=(value,rate,years)=>value/(1+rate)**years;
export const economicFromPresentValues=(pvBenefit,pvCost)=>({pvBenefit,pvCost,npv:pvBenefit-pvCost,bcr:pvCost>0?pvBenefit/pvCost:null});
export const comparePresentCosts=(conventional,alternative)=>({conventional,alternative,gap:conventional-alternative,pct:conventional>0?100*(conventional-alternative)/conventional:null});
