import { useState } from "react";
import { Check, ListChecks } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SAYINGS_PICKED, type SkillEntry } from "@/engine";
import { taskOdds } from "@/features/chargen/skillTasks";
import { useChargenStore, type ChargenState } from "@/features/chargen/store";
import { byHand, saidNow, sayOf, skillsNow } from "./past";
import { SkillTable } from "./SkillTable";

/** The best they are at a Skill, and what that means for something it is for. */
function oddsOf(state: ChargenState, skills: readonly SkillEntry[], skillId: string) {
  const level = Math.max(0, ...skills.filter((e) => e.skillId === skillId).map((e) => e.level));
  return { level, ...taskOdds({ skillId, specialization: null, level }, state.stats) };
}

/** Scene 10. Eight things people could say about them. Three of them are true. */
export function Skills() {
  const state = useChargenStore();
  const [open, setOpen] = useState(false);
  const { offered, picked } = saidNow(state);
  const skills = skillsNow(state);
  return (
    <div className="skills">
      <div
        className="sayings"
        role="group"
        aria-label={`What do people say about you? Pick ${SAYINGS_PICKED}`}
        data-missing={picked.length < SAYINGS_PICKED || undefined}
      >
        {offered.map((saying) => {
          const on = picked.includes(saying);
          const { percent, task } = oddsOf(state, skills, saying.skillId);
          return (
            <button
              key={saying.id}
              type="button"
              className="saying"
              aria-pressed={on}
              onClick={() => state.patch(sayOf(state, saying.id))}
            >
              <i className="saying-tick">{on && <Check aria-hidden />}</i>
              <span>
                <b>{saying.says}</b>
                <small>
                  {saying.skill}
                  {task && <span className="saying-task">: {task}</span>}
                </small>
              </span>
              {percent !== undefined && (
                <strong style={{ "--p": `${percent}%` } as object}>{percent}%</strong>
              )}
            </button>
          );
        })}
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <button type="button" className="quiet">
            <ListChecks aria-hidden /> Every Skill
            {byHand(state) && <small>Changed by you</small>}
          </button>
        </DialogTrigger>
        <DialogContent
          className="chair-sheet skill-sheet"
          // Not into the box: that would bring a phone's keyboard up over the list.
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
        >
          <DialogTitle>Every Skill</DialogTitle>
          <DialogDescription>
            Your points are already spent. Move any of them. A percentage is your chance at an
            ordinary try.
          </DialogDescription>
          <SkillTable />
        </DialogContent>
      </Dialog>
    </div>
  );
}
