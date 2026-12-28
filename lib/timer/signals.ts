// Speaker's time cards: which card to hold up after so many seconds. Pure, shared by the /timer page
// (components/timer) and Impromptu's "Time signals" (components/record/practice-recorder.tsx).
// Marks and elapsed time are seconds from the start. The red card is always the end of the speech.
export type Card = "green" | "yellow" | "red";
export type Marks = { green: number; yellow: number }; // seconds from the start

export type SignalState = {
    card: Card | null; // null before the first card
    word: string;      // what the card says ("" before the first card)
    left: number;      // whole seconds left; below 0 once the time is over
};

// How long before the end the "wrap up" warning starts (the Impromptu dial turns orange here too)
export const wrapUpWindow = (target: number) => (target >= 120 ? 30 : target >= 60 ? 15 : 10);

export function defaultMarks(target: number): Marks {
    const yellow = target - wrapUpWindow(target);
    return {green: Math.min(Math.round(target / 2), yellow), yellow};
}

// Green only says "Halfway" when it really is: a moved mark just says "Green"
export function cardWord(card: Card, target: number, marks: Marks): string {
    if (card === "red") return "Time";
    if (card === "yellow") return "Wrap up";
    return Math.abs(marks.green * 2 - target) <= 1 ? "Halfway" : "Green";
}

export function signalAt(elapsed: number, target: number, marks: Marks = defaultMarks(target)): SignalState {
    const seconds = Math.max(0, Math.floor(elapsed));
    const card: Card | null = seconds >= target ? "red" : seconds >= marks.yellow ? "yellow" : seconds >= marks.green ? "green" : null;
    return {card, word: card ? cardWord(card, target, marks) : "", left: target - seconds};
}

// What a screen reader hears when a card changes: once per card, never every second
export function cardSentence(card: Card, word: string): string {
    if (card === "red") return "Red card: time.";
    if (card === "yellow") return "Yellow card: wrap up.";
    return word === "Halfway" ? "Green card: halfway." : "Green card.";
}

// ---- Choosing the marks on /timer. There they are picked as time LEFT, the same way the big clock counts. ----

export const MARK_STEP = 15;
export const MIN_MARK_GAP = 5; // between green and yellow, and between yellow and the end

// The next 15-second step up or down from here (a mark that isn't on a step joins the steps)
export const stepMark = (left: number, direction: 1 | -1) =>
    (direction > 0 ? Math.floor(left / MARK_STEP) + 1 : Math.ceil(left / MARK_STEP) - 1) * MARK_STEP;

export function markLimits(target: number, marks: Marks) {
    const greenLeft = target - marks.green;
    const yellowLeft = target - marks.yellow;
    return {
        green: {min: yellowLeft + MIN_MARK_GAP, max: target - MIN_MARK_GAP},
        yellow: {min: MIN_MARK_GAP, max: greenLeft - MIN_MARK_GAP},
    };
}

// One mark moved to `left` seconds before the end, kept in order: green, then yellow, then the end
export function moveMark(target: number, marks: Marks, card: "green" | "yellow", left: number): Marks {
    const {min, max} = markLimits(target, marks)[card];
    return {...marks, [card]: target - Math.min(max, Math.max(min, left))};
}
