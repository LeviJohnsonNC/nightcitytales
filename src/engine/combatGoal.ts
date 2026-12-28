/**
 * What the people shooting at you actually want. Only somebody who came to kill is out for a
 * corpse; for everybody else the fight is over once they have what they came for.
 */
export type CombatGoal = "kill" | "capture" | "repel" | "rob" | "delay" | "protect";
