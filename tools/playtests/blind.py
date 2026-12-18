"""Check the four private blind sheets. Never open the game or publish a packet."""

import argparse
from pathlib import Path
import re

SRC = Path(__file__).resolve().parents[2] / "src"
DRAFT = "HOLD_FOR_BUILD"
LAUNCHERS = {"Office": "inquiry", "Garage": "last-call", "Bargaining": "rent", "Conversation": "rent"}
BOARD = "features/play/combatBoard/"
SHOP = "features/life/shop/"
COMBAT = {
    BOARD + "CombatCommand": ["Try something…"],
    BOARD + "CombatComposer": ["What do you do?", "Review for free", "Back to editing",
                              "Use normal turn…", "Confirm normal turn"],
    BOARD + "DispatchDialog": ["Answer the GM", "Review reply"],
    BOARD + "FieldDialog": ["Revise your plan", "Review change", "Back to the board"],
}
BARGAIN = {
    SHOP + "CounterView": ["Talk the price down"],
    SHOP + "HaggleScene": ["Pitch it in my own words"],
    SHOP + "PitchComposer": ["Review pitch", "What would you change?", "Review change", "Back to pitches"],
}
TALK = {SHOP + "CounterView": ["Say something across the counter", "Say"]}


def check(name, text, build):
    issues = []
    route = LAUNCHERS[name]
    urls = re.findall(r"https?://[^\s)]+", text)
    if urls != [f"https://nightcitytales.lovable.app/combat?playtest={route}"]:
        issues.append("wrong or extra launcher")
    if re.findall(r"\b(?:[0-9a-fA-F]{16}|HOLD_FOR_BUILD)\b", text) != [build, build]:
        issues.append("expected the same build at setup and verification")
    if re.search(r"(?im)^#+ .*?(?:directed|example|reviewer)|\bD-[OGCBS]\d|^> |\]\((?!https://)", text):
        issues.append("possible example, directed material or extra link")
    required = ["One campaign start maximum", "including failed setup", "Safety stop",
                "no replacement campaign", f"Client and Server {build}", "after refresh"]
    common = {
        "components/GameBuild": ["Game build"],
        "features/dev/CombatJobPlaytest": ["Create test campaign"],
        "routes/_authenticated/combat": [f'playtest === "{route}"'],
    }
    if route != "rent":
        controls = COMBAT
        required += ["Fixer", "never use **Use normal turn…** or **Confirm normal turn**",
                     "Dispatch office" if name == "Office" else "Garage · Redline Motors"]
        forbidden = ["Talk the price down", "Review pitch", "Back to pitches", "Say something"]
    else:
        controls = BARGAIN if name == "Bargaining" else TALK
        required += ["Oasis Megamart", "Marisol Vega"]
        forbidden = ["Review for free", "Review reply", "Revise your plan", "Try something…"]
        if controls is BARGAIN:
            required += ["Do not use Say", "daily attempt", "bargaining proposals"]
            forbidden += ["Say something across the counter"]
        else:
            required += ["explicit authorization for up to 20 ordinary Life turns",
                         "can advance time", "Use **Say**", "stop before rolling"]
            forbidden += ["Talk the price down", "Review pitch", "Back to pitches", "free review"]
    section = "## Speak to the seller" if controls is TALK else "## Use only free review"
    if controls is not TALK:
        required.append("No more than 20 review submissions total")
    if text.count(section) != 1 or "frozen.md" not in text.partition(section)[0]:
        issues.append("freeze intentions before the correct interaction section")
    instructions = text.partition(section)[2].split("\n## ", 1)[0]
    if any(word.lower() in text.lower() for word in forbidden):
        issues.append("control belongs to another interaction")
    for component, labels in (common | controls).items():
        source = (SRC / (component + ".tsx")).read_text(encoding="utf-8")
        for label in labels:
            if ('"Say"' if label == "Say" else label) not in source:
                issues.append(f"{component} no longer contains {label}")
            if component in controls and label not in instructions:
                issues.append(f"missing control after freeze: {label}")
    for phrase in required + ["Game build", "Create test campaign"]:
        if phrase not in text:
            issues.append("missing safeguard or setup: " + phrase)
    return issues


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--build", default=DRAFT, help="expected client and server revision")
    parser.add_argument("--render", type=Path, help="stamp drafts into a NEW directory with --build")
    args = parser.parse_args()
    if args.render or args.build != DRAFT:
        if not re.fullmatch(r"[0-9a-f]{16}", args.build):
            parser.error("provide a verified 16-digit lowercase hexadecimal build")
    files = {name + ".md" for name in LAUNCHERS}
    if {path.name for path in args.folder.iterdir()} != files:
        parser.error("blind folder must contain only " + ", ".join(sorted(files)))
    sheets = {}
    errors = []
    for name in LAUNCHERS:
        path = args.folder / (name + ".md")
        if not path.is_file() or path.is_symlink():
            parser.error(f"{path.name} must be a regular file")
        text = path.read_text(encoding="utf-8")
        if args.render:
            if text.count(DRAFT) != 2:
                parser.error(f"{path.name} is not a held draft")
            text = text.replace(DRAFT, args.build)
        errors.extend(f"{name}: {issue}" for issue in check(name, text, args.build))
        sheets[path.name] = text
    if errors:
        parser.error("\n".join(errors))
    if args.render:
        args.render.mkdir(mode=0o700)
        for filename, text in sheets.items():
            (args.render / filename).write_text(text, encoding="utf-8")
    print(f"{args.build} · 4 sheets passed static checks. Rehearsal and release remain separate.")


if __name__ == "__main__":
    main()
