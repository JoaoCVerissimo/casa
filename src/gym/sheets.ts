/** The places in the gym, and what each of them says. */
export const sheets = [
  { id: 'workout', name: 'Today’s workout', label: 'Today’s workout', text: 'Pick what to train and how long you have. The coach does the rest, except for the training.' },
  { id: 'exercises', name: 'Every exercise', label: 'Every exercise', text: 'Point at a muscle, or go through the list. The coach shows whatever you open.' },
  { id: 'diary', name: 'The diary', label: 'The diary', text: 'It writes itself, one finished workout at a time.' },
] as const;
