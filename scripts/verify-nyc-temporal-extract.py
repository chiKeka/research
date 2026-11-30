#!/usr/bin/env python3
"""Offline audit of the NYC study's frozen source query and completed-pair extraction.

Provide selected-column raw JSON from the published source query and the
completed-pair fixture. No source rows are written or printed. An updated
live query is not the same study; exact byte hashes are part of provenance.
"""
import argparse
import calendar
from collections import Counter, defaultdict
from datetime import date
from hashlib import sha256
import json
from pathlib import Path

SOURCE_SHA='a228e86b49cad83a909c5582abcd3ba5f0dbd863d4c20ba9f9236fa892e71867'
PAIRS_SHA='705cedffaab3d51275e56d7b3bd179734fed9f5b75a9d2b13f44038c490e6b22'
MONTH_DAYS=30.436875

def day(s):
    return date.fromisoformat(s[:10])

def proxy(row):
    y,m=int(row['reporting_period'][:4]),int(row['reporting_period'][4:])
    return max(day(row['data_date']),date(y,m,calendar.monthrange(y,m)[1]))

def extract(rows):
    groups=defaultdict(list)
    for row in rows:
        groups[row['pid']].append(row)
    excluded=Counter()
    pairs={}
    for pid,records in groups.items():
        actual_reports=[r for r in records if r['completion_date_type']=='Actual']
        forecasts=[r for r in records if r['completion_date_type']=='Forecast' and r.get('current_phase')=='Construction']
        if not actual_reports or not forecasts:
            excluded['noForecastOrActual']+=1;continue
        dates={day(r['completion_date']) for r in actual_reports}
        if len(dates)!=1:
            excluded['conflictingActual']+=1;continue
        actual=next(iter(dates))
        valid=[(proxy(r),day(r['completion_date'])) for r in forecasts if proxy(r)<actual and proxy(r)<day(r['completion_date'])]
        if not valid:
            excluded['noValidOrigin']+=1;continue
        origin=min(o for o,_ in valid)
        earliest={f for o,f in valid if o==origin}
        if len(earliest)!=1:
            excluded['ambiguousForecast']+=1;continue
        forecast=next(iter(earliest))
        planned=(forecast-origin).days/MONTH_DAYS
        actual_months=(actual-origin).days/MONTH_DAYS
        if not .25<=planned<=240 or not 0<=actual_months<=240:
            excluded['outOfRange']+=1;continue
        knowns=[proxy(r) for r in actual_reports if proxy(r)>=actual]
        if not knowns:
            excluded['actualUnavailable']+=1;continue
        known=min(knowns)
        pairs[pid]={'pid':pid,'origin':str(origin),'known':str(known),'forecast':str(forecast),'actual':str(actual),'planned':planned,'actualMonths':actual_months}
    return len(groups),excluded,pairs

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source',type=Path)
    parser.add_argument('pairs',type=Path)
    a=parser.parse_args()
    raw=a.source.read_bytes()
    fixture=a.pairs.read_bytes()
    if sha256(raw).hexdigest()!=SOURCE_SHA or sha256(fixture).hexdigest()!=PAIRS_SHA:
        raise SystemExit('Frozen source or pair fixture SHA256 differs; do not treat as this study.')
    rows=json.loads(raw);manifest=json.loads(fixture)
    count,excluded,pairs=extract(rows)
    assert len(rows)==manifest['rawCount'] and count==manifest['pidCount']
    assert {k:excluded[k] for k in manifest['excluded']}==manifest['excluded']
    assert pairs=={r['pid']:r for r in manifest['pairs']}
    print(f'Verified {len(rows)} raw rows; {count} unique projects; {len(pairs)} exact eligible completed pairs; all exclusion counts and pair fields match.')
if __name__=='__main__':
    main()
