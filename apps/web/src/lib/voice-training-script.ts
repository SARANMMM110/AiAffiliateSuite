/** Single complete voice-training script (one continuous reading). */
export const VOICE_TRAINING_SCRIPT = `Hello! Thanks for listening while I record a short sample for my personal AI voice. I'm going to talk the way I normally would with a friend—relaxed, clear, and a little bit spontaneous. First, a small morning habit: I usually warm up with a glass of water before I check any messages. Lately I've been trying to keep my desk tidy and finish one focused task before lunch. It isn't perfect every day, but showing up still counts. I also like asking myself simple questions—What matters most today? What can wait until tomorrow? Somehow those quiet pauses make the rest of the day feel lighter, even when plans change without warning.`;

export function fullTrainingScript(): string {
  return VOICE_TRAINING_SCRIPT;
}
