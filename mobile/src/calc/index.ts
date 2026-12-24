import { againstRd, consolidation, eligibility, emi, penalty, reagreement } from "./loans";
import { dividend, insurance, recurring, saakh, savings } from "./others";

/** Every calculator besides loan closure, in the order they are listed. */
export const CALCS = [
  emi, penalty, eligibility, againstRd, consolidation, reagreement,
  recurring, savings,
  dividend, insurance, saakh,
];
export const calcOf = (id: string) => CALCS.find((c) => c.id === id);
