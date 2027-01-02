import type { components } from './schema';

/** Short names for the server's types. schema.d.ts is written by a command, never by hand. */
type Schemas = components['schemas'];

export type Answer = Schemas['Answer'];
export type Bootstrap = Schemas['Bootstrap'];
export type ListChange = Schemas['ListChange'];
export type ListRow = Schemas['ListRow'];
export type Me = Schemas['Me'];
export type MeChange = Schemas['MeChange'];
export type Numbers = Schemas['Numbers'];
export type Problem = Schemas['Problem'];
export type Question = Schemas['Question'];
export type SessionIn = Schemas['SessionIn'];
export type SessionItem = Schemas['SessionItem'];
export type SessionTotal = Schemas['SessionTotal'];
export type Workout = Schemas['Workout'];
export type WorkoutIn = Schemas['WorkoutIn'];
