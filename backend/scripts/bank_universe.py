"""
The bank universe for Run Rate: the 3 banks that failed in the March-May
2023 regional banking crisis, plus a curated set of 14 healthy mid-size /
regional bank peers of broadly comparable size, chosen to span a similar
asset range ($10B-$300B) and include several banks that, like SVB and
First Republic, serve concentrated tech/professional or coastal-affluent
deposit bases (East West Bank, Cathay Bank, Western Alliance) -- the
closest real comparison set, not a strawman of giant diversified banks.

FDIC certificate numbers (CERT) were looked up live against the FDIC
BankFind Suite institutions endpoint and spot-checked against each bank's
own reported year-end 2022 total assets (a public, well-known number) to
confirm the correct entity was matched -- several of these bank names are
shared by multiple unrelated small institutions in the FDIC's database.
"""
from __future__ import annotations

FAILED_BANKS = [
    {
        "cert": 24735,
        "name": "Silicon Valley Bank",
        "state": "CA",
        "failure_date": "2023-03-10",
        "failure_note": (
            "Closed by the California Department of Financial Protection "
            "and Innovation on March 10, 2023, after a March 8 announcement "
            "of a $1.8B realized loss on AFS securities sales plus a "
            "failed capital raise triggered a ~$42B deposit run on March 9 "
            "(per the FDIC's own October 2023 material-loss review)."
        ),
    },
    {
        "cert": 57053,
        "name": "Signature Bank",
        "state": "NY",
        "failure_date": "2023-03-12",
        "failure_note": (
            "Closed by the New York State Department of Financial Services "
            "on March 12, 2023, two days after SVB, amid a rapid deposit "
            "run driven partly by contagion fear and the bank's own large "
            "uninsured commercial deposit base (incl. crypto-adjacent "
            "deposits)."
        ),
    },
    {
        "cert": 59017,
        "name": "First Republic Bank",
        "state": "CA",
        "failure_date": "2023-05-01",
        "failure_note": (
            "Seized by the OCC and sold to JPMorgan Chase on May 1, 2023, "
            "after a slower-motion ~7-week run (partially stemmed by an "
            "$30B interbank deposit lifeline on March 16) exposed large "
            "unrealized losses concentrated in its low-rate jumbo "
            "mortgage and securities book."
        ),
    },
]

PEER_BANKS = [
    {"cert": 57512, "name": "Western Alliance Bank", "state": "AZ"},
    {"cert": 2270, "name": "Zions Bancorporation, N.A.", "state": "UT"},
    {"cert": 588, "name": "M&T Bank", "state": "NY"},
    {"cert": 6560, "name": "Huntington National Bank", "state": "OH"},
    {"cert": 6672, "name": "Fifth Third Bank", "state": "OH"},
    {"cert": 12368, "name": "Regions Bank", "state": "AL"},
    {"cert": 57957, "name": "Citizens Bank, N.A.", "state": "RI"},
    {"cert": 31628, "name": "East West Bank", "state": "CA"},
    {"cert": 18503, "name": "Cathay Bank", "state": "CA"},
    {"cert": 34383, "name": "Texas Capital Bank", "state": "TX"},
    {"cert": 3832, "name": "Old National Bank", "state": "IN"},
    {"cert": 18221, "name": "Webster Bank, N.A.", "state": "CT"},
    {"cert": 34967, "name": "Popular Bank", "state": "NY"},
    {"cert": 18053, "name": "Bank of Hawaii", "state": "HI"},
]

ALL_BANKS = FAILED_BANKS + PEER_BANKS

#: Quarters pulled for every bank -- the 8 quarters from 2021 Q1 through
#: 2022 Q4, the last full Call Report on file for all three failed banks
#: before they were closed in March-May 2023. Peers are pulled over the
#: identical window so the comparison is apples-to-apples in calendar time,
#: not "failed banks near failure" vs. "peers today."
REPDTE_START = "20210101"
REPDTE_END = "20221231"

FIELDS = ",".join([
    "CERT", "NAME", "REPDTE", "ASSET", "DEP", "EQ", "SC",
    "DEPINS", "DEPUNINS", "NETINC", "ROA", "STALP", "STNAME", "CITY",
])
