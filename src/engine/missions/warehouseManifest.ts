import type { Mission } from "../mission";

export const WAREHOUSE_OFFERED = "warehouse_manifest_offered";
export const WAREHOUSE_BEAT = "receiving";
const objective = { key: "deliver_manifest", text: "Deliver the warehouse manifest" };

export const WAREHOUSE_MANIFEST: Mission = {
  id: "warehouse_manifest",
  title: "The Warehouse Manifest",
  source: "Night City Tales",
  reward: { eurobucksPerHead: 500, notes: "Payable on delivery of the original manifest." },
  offer: {
    brokerName: "Your fixer",
    brokerKey: "fixer",
    brokerLine: "Work from your fixer.",
    patronName: "Maribel Soto",
    patronOrg: "Independent freight broker",
    district: "North Heywood",
    districtKey: "north_heywood",
    opposition: "One depot guard on the night shift.",
    pitch:
      "There's a freight manifest on a rack in a North Heywood warehouse. My client needs the signed original. Bring it out through the loading door and the fee is yours.",
    ask: "Recover the original freight manifest and leave through the loading door.",
  },
  startBeatId: WAREHOUSE_BEAT,
  beats: [
    {
      id: WAREHOUSE_BEAT,
      type: "climax",
      title: "The receiving floor",
      playerBrief:
        "The signed original is on a rack inside. Take it and leave through the loading door. A depot guard is on shift.",
      gmBrief:
        "The depot guard is protecting the receiving floor. The saved battlefield determines who gets the manifest.",
      encounter: true,
      objectives: [objective],
      exits: [
        {
          to: "delivered",
          label: "Deliver the manifest",
          requires: ["manifest_delivered"],
          completes: [objective.key],
        },
        {
          to: "withdrew",
          label: "Report the withdrawal",
          requires: ["manifest_withdrew"],
          fails: [objective.key],
        },
        {
          to: "defeated",
          label: "Report the loss",
          requires: ["manifest_defeated"],
          fails: [objective.key],
        },
      ],
    },
    {
      id: "delivered",
      type: "resolution",
      title: "Manifest delivered",
      gmBrief: "The client receives the original manifest.",
      exits: [],
    },
    {
      id: "withdrew",
      type: "resolution",
      title: "Left empty-handed",
      gmBrief: "The manifest stayed at the depot.",
      exits: [],
    },
    {
      id: "defeated",
      type: "resolution",
      title: "Manifest lost",
      gmBrief: "The depot kept the manifest.",
      exits: [],
    },
  ],
};
