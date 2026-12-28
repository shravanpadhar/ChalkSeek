export const REPO = "https://github.com/shravanpadhar/chalkseek";
export const COURSE = "https://ocw.mit.edu/courses/6-034-artificial-intelligence-fall-2010/";
export const CC = "https://creativecommons.org/licenses/by-nc-sa/4.0/";

export const EXAMPLES = [
  "How does alpha-beta pruning avoid extra work?",
  "What is the kernel trick in support vector machines?",
  "Why does boosting combine weak classifiers?",
  "How does back propagation work?",
];

export type Example = { question: string; href: string; saved: boolean };
