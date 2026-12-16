#!/usr/bin/env python3
"""Recreate the example traces on the public signal page with Python 3 alone.

Run python3 make_traces.py to write traces.csv beside this script and print
the comparison. The pair and reference are embedded so no inputs are needed.
CSV time is the zero-based exposure sample index, in ms. Each receiver value
is the state AFTER that sample updates the receiver. The audit reports the
receiver's peak time as sample index + 1 ms. All amplitudes are synthetic.
"""
import csv
from math import exp, isclose, log
from pathlib import Path

# pair.json example, in order: cargo, probability, tau, gain, refill, spread, Km.
# Refill has no effect on a single rested pulse.
A = (0.73, 0.45599999999999996, 70., 0.962, 85., 0., 1.8)
B = (0.8200000000000001, 0.45599999999999996, 70., 0.962, 85., 10., 5.4)
REFERENCE = (1., 0.45, 80., 1., 140., 0., 1.8)
WINDOWS = (10, 25, 50, 100)


def simulate(params, level=1.0):
    cargo, pr, tau, gain, _, spread, km = params
    spread = int(spread)
    portion = 4 * pr * cargo * level / 3
    k = 1 / 300
    vmax = km * (1 / tau - k)
    def slope(z):
        return -z * (k + vmax / (km + z))

    rr = exp(-1 / 55)
    filt = 1 - exp(-1 / 25)
    exposure, receiver, filtered = [], [], []
    x = r = y = 0.0
    # Full audit horizon for area, including the last 20 extra samples for B.
    for t in range(901 + 2 * spread):
        x += portion * ((t == 0) + (t == spread) + (t == 2 * spread))
        r = r * rr + x / (0.8 + x) * (1 - rr)
        y += filt * (x - y)
        exposure.append(x)
        receiver.append(gain * r)
        filtered.append(y)
        # One fourth-order Runge–Kutta step over the next millisecond.
        a = slope(x)
        b = slope(x + a / 2)
        c = slope(x + b / 2)
        d = slope(x + c)
        x += (a + 2*b + 2*c + d) / 6
    return exposure, receiver, filtered


def tail_tau(x):
    # Minus reciprocal of the fitted log-exposure slope at samples 150..400.
    times = range(150, 401)
    return -sum((t-275)**2 for t in times) / sum((t-275)*log(x[t]) for t in times)


def readouts(params, signals):
    x, r, filtered = signals
    out = {
        "receiver_peak": max(r),
        "exposure_peak": max(x),
        "exposure_auc": sum(x),
        "receiver_peak_time": 1 + r.index(max(r)),
        "tau_fixed": tail_tau(x),
        "tau_half": tail_tau(simulate(params, 0.5)[0]),
    }
    for window in WINDOWS:
        out[f"raw_{window}ms"] = sum(x[:window])
        out[f"filtered25_{window}ms"] = sum(filtered[:window])
    return out


def main():
    params = (A, B, REFERENCE)
    traces = [simulate(p) for p in params]
    a, b, ref = [readouts(p, trace) for p, trace in zip(params, traces)]
    print("Exposure peak sample times in ms (A, B, reference)",
          [x.index(max(x)) for x, _, _ in traces])
    print("Comparison uses 3% of the reference or 5 ms for receiver peak time.")
    print("feature,A,B,reference,absolute_difference,tolerance,fraction_used,separated")
    # The four omitted grid features match exactly because probability, gain
    # and refill are identical. These ratios reproduce the other pair.json entries.
    expected = [0.5469136910905439, 0.19146173668540795, 0.45255374325189257,
                0.4, 0.44849354939344127, 0.17425405450679288]
    for i, name in enumerate(a):
        tol = 5.0 if name == "receiver_peak_time" else 0.03 * ref[name]
        delta = abs(a[name] - b[name])
        if i < len(expected):
            assert isclose(delta / tol, expected[i], abs_tol=1e-10)
        values = (a[name], b[name], ref[name], delta, tol, delta / tol)
        print(name, *[f"{v:.10f}" for v in values], delta > tol + 1e-12, sep=",")
    xa, ra, _ = traces[0]
    xb, rb, _ = traces[1]
    with Path(__file__).with_name("traces.csv").open("w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(("time_ms", "exposure_A", "exposure_B", "receiver_A", "receiver_B"))
        for t in range(901):
            writer.writerow([t] + [f"{v[t]:.15f}" for v in (xa, xb, ra, rb)])


if __name__ == "__main__":
    main()
