"""Original key poses, in the game's right / forward / up coordinates.

Work at 30 fps. Positions are mm, turns are degrees. The hand vectors point
down the metacarpals and through the back of the hand. 1 means a straight digit.
"""

# Weight on the right boot. The free elbow hangs behind the hand. Keep the
# other thumb in the opening as the pelvis turns. The eyes find the cuff
# before the chin arrives. Lead out with the eyes and let the fingers trail.
REST = dict(
    root=(73, -26, 934), belt=(-11, -6.5), chest=(-18, 5.1, 3.95),
    head=(28, 1.75, -6), right=(187, 8, 89), left=(-185, -3, 87),
    upper=(.101, -.152, -.986), lower=(.017, .404, -.915),
    fingers=(-.134, .288, -.947), back=(.805, .565, -.1),
    curl=(.61, .48, .37, .28), face=(.045, .234, .192, .244, -.012, .325, .024, 0),
)
LISTEN = dict(
    root=(66, -20, 934), chest=(-10, 4.6, 3.65), head=(15, .5, -2.1),
    right=(184, 9, 85), upper=(.115, -.082, -.99), lower=(.01, .39, -.92),
    fingers=(-.059, .232, -.97), curl=(.61, .54, .48, .39),
    face=(0, .095, .14, .075, .01, -.13, .042, 0),
)
CHECK = dict(
    root=(44, 5, 928), belt=(-7, -4.6), chest=(4, 9.1, 2.25),
    head=(-4, 34.5, 3.22), right=(176, 49, 102), left=(-185, -10, 87),
    upper=(.111, .672, -.735), lower=(-.808, .402, .431),
    fingers=(-.945, .284, .22), back=(.026, -.41, .963),
    curl=(.532, .321, .19, .081), face=(0, -.17, -.245, -.08, .93, .41, -.22, .92),
)
KOA = {
    0: REST,
    18: dict(head=(27, 2, -5.7), face=(.037, .198, .156, .217, .02, .284, .021, 0)),
    25: dict(face=(0, .13, .095, .057, .03, -.14, .01, 0)),
    41: LISTEN,
    51: LISTEN,
    55: dict(upper=(.176, -.173, -.97), lower=(.028, .391, -.92),
             right=(189, 1, 92), head=(14, 2, -2), curl=(.41, .31, .22, .16),
             face=(.2, -.57, .035, 0, .52, -.095, 0, .11)),
    57: dict(face=(1, -.53, 0, 0, .71, -.03, 0, .19)),
    60: dict(root=(58, -11, 931), chest=(-7, 5.8, 3.5), head=(6, 10, .5),
             right=(186, 17, 100), upper=(.25, .093, -.964), lower=(-.245, .919, -.31),
             fingers=(-.23, .847, -.492), back=(.83, .42, .42),
             face=(.18, -.41, -.06, -.03, .9, .085, -.04, .5)),
    64: dict(chest=(-2, 7.6, 2.6), head=(-4, 21, 1.85),
             upper=(.2, .42, -.887), lower=(-.651, .723, .23),
             fingers=(-.761, .633, .128), back=(.34, -.09, .94),
             face=(0, -.07, -.125, -.06, 1, .21, -.08, .89)),
    71: CHECK,
    79: dict(upper=(.09, .69, -.719), lower=(-.822, .423, .389),
             head=(-3, 34.8, 4.1), fingers=(-.97, .271, .235), back=(-.061, -.65, .75),
             face=(0, .19, -.36, -.11, .95, .49, -.37, .97)),
    86: dict(face=(0, .13, -.4, -.12, .92, .56, -.4, .985)),
    91: dict(face=(0, -.102, -.34, -.115, .955, .52, -.38, .98)),
    105: dict(head=(-3, 34., 3.7), right=(174, 54, 105),
              lower=(-.814, .393, .43), curl=(.51, .323, .21, .101),
              face=(0, -.088, -.19, .04, .918, .48, -.225, .94)),
    113: dict(face=(0, -.086, -.17, .095, .904, .47, -.18, .94)),
    116: dict(face=(.25, .42, .23, .045, .14, .28, .055, .2)),
    119: dict(head=(3, 19, 1.3), face=(.03, .53, .32, .075, -.22, .14, .125, 0)),
    124: dict(root=(53, -2, 929), chest=(-3, 6.9, 2), head=(20, 2, -1),
              right=(186, 31, 99), upper=(.251, .38, -.89), lower=(-.646, .76, .032),
              fingers=(-.765, .633, .087), back=(.26, -.31, .921),
              face=(0, .184, .21, .055, -.084, .19, .071, 0)),
    130: dict(chest=(-7, 4.5, 3.25), right=(189, 11, 92),
              upper=(.204, -.019, -.98), lower=(-.17, .814, -.554),
              fingers=(-.177, .903, -.4), back=(.891, .29, .395),
              head=(23, -3, -3.4), curl=(.721, .61, .52, .41)),
    137: {**LISTEN, "upper": (.146, -.224, -.965), "lower": (.046, .222, -.973),
          "head": (22, -2.2, -3.85), "fingers": (.042, .069, -.997)},
    144: dict(upper=(.115, -.078, -.99), lower=(-.04, .408, -.913),
              head=(21, -2, -3.7), fingers=(-.075, .284, -.956)),
    157: REST,
    180: REST,
    188: dict(face=(0, -.43, .03, .04, -.13, -.17, -.13, 0)),
    198: dict(head=(4, 0, -1), chest=(-16, 3, 5.4),
              face=(0, -.19, -.1, -.13, .089, -.32, -.28, .04)),
    214: dict(head=(4.5, .35, -1), face=(.08, -.16, .04, -.06, .064, -.22, -.125, .02)),
    218: dict(face=(0, .43, .067, .01, -.075, -.05, .02, 0)),
    230: REST,
    240: REST,
}

# Moving a single object drives the two wrist targets. Relative to the
# sternum, not space. Both elbows have independent poles. The firing elbow
# comes up only once the other hand has started to bear the load.
CARRY = dict(
    root=(5, 5, 863), belt=(-19, -2), chest=(-21, 10.2, 1.4), head=(26, -4, 2),
    right=(158, 8, 103), left=(-152, 36, 87),
    grip=(36, 240, -78), aim=(-.505, .695, -.511),
    rear=(.642, -.32, -.94), front=(-.31, -.21, -1),
    face=(0, .142, -.136, .01, .18, -.19, -.23, .08)
)
AIM = dict(
    root=(12, 40, 833), belt=(-18, -1), chest=(-27, 16.9, -.76), head=(29, 5.6, 14.5),
    right=(151, 6, 139), left=(-146, 58, 118),
    grip=(101, 287, 165), aim=(0, 1, 0),
    rear=(.393, -.155, -1), front=(-.307, -.048, -1),
    face=(0, .035, -.758, -.092, .015, .27, -.71, .05)
)
ECHO = {
    0: CARRY,
    4: dict(head=(22, -3.8, 3), grip=(52, 245, -57), aim=(-.472, .7, -.502),
            face=(0, -.14, -.24, -.01, -.106, .065, -.28, .045)),
    9: dict(root=(9, 19, 852), chest=(-23, 13, .2),
            head=(22, -3, 4.2), right=(159, 8, 115), left=(-151, 45, 97),
            grip=(84, 263, -5), aim=(-.355, .795, -.445),
            rear=(.728, -.29, -.96), front=(-.37, -.197, -1)),
    15: dict(root=(11, 27, 845), chest=(-25, 15, -.2), head=(25, -2, 6),
             right=(155, 11, 123), left=(-146, 53, 105), grip=(119, 288, 69),
             aim=(-.125, .947, -.327), rear=(.704, -.287, -.95), front=(-.327, -.11, -1),
             face=(0, -.055, -.47, -.03, -.045, .173, -.51, .046)),
    23: dict(root=(12, 38, 836), chest=(-27, 16.27, -.6), head=(28, 3.8, 11.1),
             grip=(109, 295, 139), aim=(-.016, .995, -.068),
             right=(153, 7, 134), left=(-146, 58, 113),
             rear=(.451, -.213, -1), front=(-.246, -.064, -1)),
    30: AIM,
}
