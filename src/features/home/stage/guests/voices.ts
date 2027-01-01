import type { Person } from "../person";
import type { Line } from "./exchanges";

type Actor = { person: Person; ready: boolean; friend: { key: string }; saying: number };
/** Only one voice at a time. Let an arriving cast finish loading before
 * placing the bubble. A new turn replaces the rest of the exchange. */
export class Voices {
  private queue: Line[] = [];
  private next = 0;
  private lines = false;
  private seq: number | undefined;
  answer(seq: number, lines: Line[] | undefined) {
    if (seq === this.seq) return;
    this.seq = seq;
    this.queue = lines ?? [];
    this.lines = !!this.queue.length;
    this.next = 0.18;
  }
  smallTalk(lines: Line[]) {
    if (this.lines || this.queue.length) return;
    this.queue = lines;
    this.next = 0.45;
  }
  clear() {
    this.queue = [];
    this.lines = false;
  }
  live<T extends Actor>(
    dt: number,
    you: Person,
    people: T[],
    say: (actor: T, line: string) => void,
  ) {
    if (!this.queue.length || (this.next -= dt) > 0) return;
    const line = this.queue[0]!;
    const source = people.find((a) => a.friend.key === line.key);
    if (source && !source.ready && this.next > -10) return;
    this.queue.shift();
    if (!source?.ready) return;
    const target = people.find((a) => a.ready && a.friend.key === line.to);
    if (line.line) say(source, line.line);
    const span = line.line ? source.saying : 2.2;
    source.person.react((target?.person ?? you).tall.at, line.reaction ?? "talk", span);
    you.react(source.person.tall.at, target ? "listen" : "nod", span);
    for (const r of people) {
      if (r === source || !r.ready || r.person.walking) continue;
      r.person.react(source.person.tall.at, r === target ? "nod" : "listen", span);
    }
    this.next = span + 0.14;
  }
}
