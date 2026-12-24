import type { Screen } from "./LoanApp";
import { emptyForm, type LoanForm } from "./loanForm";
import { monthIndex, monthKeyFromIndex } from "./loanEngine";

const KEY = "fibe-tour";
export const tourSeen = () => {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return true;
  }
};
export const rememberTour = () => {
  try {
    localStorage.setItem(KEY, "seen");
  } catch {
    // it is then offered again next time
  }
};

export interface Step {
  screen: Screen;
  /** What is lit up. Without one the words stand alone in the middle. */
  spot?: string;
  /** What is pressed to get here. */
  tap?: string;
  title: string;
  text: string;
  /** The example loan as this step starts, and the changes that then happen by themselves. */
  form: LoanForm;
  type?: Array<"loanAmt" | "monthlyPrincipal" | "outstandingPrincipal">;
  then?: Partial<LoanForm>;
}

/** The figures the tour types in. */
export const EXAMPLE = { loanAmt: 300000, monthlyPrincipal: 3750, outstandingPrincipal: 225000 };

/** Every step says how the example loan starts, so going back always works. */
export const tourSteps = (): Step[] => {
  const blank = emptyForm();
  const entered = { ...blank, ...EXAMPLE };
  // The month before the closing month, unless that falls in the year before and would be out of sight.
  const closing = monthIndex(blank.asOfDate);
  const missed = { ...entered, unpaidMonths: [monthKeyFromIndex(closing % 12 ? closing - 1 : closing)] };
  return [
    {
      screen: "home",
      title: "See how the app works",
      text: "A short tour with an example loan. It moves by itself, and you can stop it at any time",
      form: blank,
    },
    {
      screen: "loan",
      spot: "loan-figures",
      tap: "main-closure",
      title: "Enter the loan",
      text: "Type the loan amount, the monthly principal and the principal still owed",
      form: blank,
      type: ["loanAmt", "monthlyPrincipal", "outstandingPrincipal"],
    },
    {
      screen: "loan",
      spot: "live",
      title: "The answer follows you",
      text: "The amount to close changes as you type. Press it to see the full answer",
      form: entered,
    },
    {
      screen: "months",
      spot: "months",
      tap: "tab-months",
      title: "Mark the unpaid months",
      text: "Press each month that was not paid. Interest and penalty are added for you",
      form: entered,
      then: { unpaidMonths: missed.unpaidMonths },
    },
    {
      screen: "closure",
      spot: "answer",
      tap: "tab-closure",
      title: "The amount to close",
      text: "What the member pays to close the loan on the date you chose",
      form: missed,
    },
    {
      screen: "closure",
      spot: "quick",
      title: "Share it or keep it",
      text: "Send a PDF, copy the text, save the loan on this phone, or start a new one",
      form: missed,
    },
    {
      screen: "charts",
      spot: "charts",
      tap: "tab-charts",
      title: "See how it was worked out",
      text: "Every part of the amount in pictures, so you can explain it to the member",
      form: missed,
    },
    {
      screen: "statement",
      spot: "statement",
      tap: "tab-statement",
      title: "The full statement",
      text: "Every figure line by line, ready to share",
      form: missed,
    },
    {
      screen: "calcs",
      spot: "calcs",
      tap: "main-calcs",
      title: "More calculators",
      text: "EMI, penalty, RD interest, dividend and more. All of them work without internet",
      form: missed,
    },
    {
      screen: "saved",
      spot: "saved",
      tap: "top-saved",
      title: "Your saved loans",
      text: "Open a saved loan again, or make a backup of all of them",
      form: missed,
    },
    {
      screen: "settings",
      spot: "settings",
      tap: "top-settings",
      title: "Make it yours",
      text: "Change the look and the language here. Further down you can set a PIN and see this tour again",
      form: missed,
    },
    {
      screen: "home",
      spot: "server",
      title: "For staff of the society",
      text: "Sign in on the office Wi-Fi to find a member, see their score and statement, and read the society's notices",
      form: missed,
    },
    {
      screen: "home",
      title: "You are ready",
      text: "The example loan is gone. Enter your first loan to begin",
      form: blank,
    },
  ];
};
