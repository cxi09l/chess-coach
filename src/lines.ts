import type { Rating } from "./analyse";

/** The coach's own lines. Every one is recorded, so run scripts/voice/lines.py and record.py after a change. */
export const OPEN: Record<Exclude<Rating, "brilliant">, string[]> = {
  book: ["Book move.", "Known theory.", "Still in the book.", "Somebody did their homework.", "Straight from the textbook.", "The old masters are nodding.", "So far, so normal."],
  great: ["What a move!", "Oh, that is nasty. Great move!", "Hello! Where did that come from?", "The only good move, and you found it!", "That is a grown up chess move!", "Ice cold. Absolutely ice cold.", "Somebody call the police, because that was a robbery!"],
  best: ["Best move.", "Spot on.", "Nothing to complain about.", "The computer agrees. The computer is impressed.", "I would shake your hand if I had one.", "Perfect. Next!", "Exactly right.", "Are we sure this is not a robot?", "That is the one!", "Look at you, playing chess and everything.", "Top of the class.", "Yes. Yes. A thousand times yes."],
  excellent: ["Excellent. Very solid.", "Clean.", "Smooth. Like butter.", "Very sensible. Suspiciously sensible.", "I like it. I like it a lot.", "Calm, tidy, professional.", "No notes.", "My grandmother would be proud, and she is very strict.", "That will do nicely."],
  good: ["Good move.", "Not bad at all.", "Sure. That works.", "It is not flashy, but it pays the bills.", "Fine by me.", "A solid seven out of ten.", "Okay, I see you.", "Decent. Let's keep moving."],
  inaccuracy: ["Hmm. A bit loose.", "Okay, but you could have played better.", "It is a move. That is the nicest thing I can say.", "I am not angry. I am just disappointed.", "Eh. I have seen better. I have seen it one move ago.", "That move was made with confidence, and very little else.", "We can work with this. Barely.", "Somewhere, a chess teacher just sighed."],
  mistake: ["Oh no. That is a mistake.", "Why? Why would you do that?", "Hold on. Rewind. What was that?", "Did the mouse slip? Please say the mouse slipped.", "That move needed another ten seconds of thinking.", "I had to look away for a second.", "Bold. Wrong, but bold.", "Who told you that was a good idea?", "And just like that, the mood has changed."],
  miss: ["It was right there! Missed it.", "You could have played better!", "The gift was on the table! Nobody opened it!", "Hello? The door was wide open!", "So close! And yet, so very far.", "Everybody saw it except the person playing.", "Opportunity knocked, and we pretended not to be home.", "I am pointing at the board! I am pointing at it!"],
  blunder: ["Nooo! Blunder!", "Oh no. Oh no, no, no.", "Somebody turn off the cameras!", "Ladies and gentlemen, we have a situation!", "That is not a move. That is a cry for help!", "I need to sit down. I need water.", "Delete the game! Delete the account! Move to another country!", "We were having such a nice time!", "What was that? No, seriously, WHAT WAS THAT?"],
};

export const LOST: Record<string, string[]> = {
  queen: ["No! Not the queen! She had a family!", "The queen! You left the QUEEEEN!"],
  rook: ["The rook! It was just standing there, minding its own business!", "A whole rook! Gone! Like a sock in the laundry!"],
  bishop: ["Say goodbye to the bishop. It never saw it coming.", "The bishop is hanging! Somebody help the bishop!"],
  knight: ["The poor horse! What did the horse ever do to you?", "The knight has been left out in the cold!"],
};

export const MATE = ["And that is CHECKMATE! Pack it up, everybody, go home!", "CHECKMATE! Turn off the lights, it is over!", "CHECKMATE! Somebody frame that move and hang it on the wall!"];
