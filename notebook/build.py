"""Builds waivnest.ipynb from the cells below, so the notebook can be reviewed as plain text.

    python build.py            writes waivnest.ipynb
    python build.py --run      writes it and runs every cell
"""
import sys
import nbformat as nbf

cells = []
def md(text): cells.append(nbf.v4.new_markdown_cell(text.strip()))
def code(text): cells.append(nbf.v4.new_code_cell(text.strip("\n")))

md("""
# Waivnest: adoption fees that are paid only when a pet goes home

A donor pays into a fund. The fund promises to pay the adoption fee of a pet that is likely to be left waiting. The rescuer is paid only if the pet is adopted. If nobody adopts the pet in 30 days, the promise ends and the money moves to another pet.

Some promises are never called on, so the fund can safely promise more than it holds. How much more depends on one number per pet: **the chance it is adopted within 30 days**. This notebook estimates that number, checks how far it can be trusted, and tests the fund on pets the model never saw.

1. Load and check the data
2. Look at who waits
3. Predict adoption within 30 days and waiting past 100 days, tested on rescuers the model never saw
4. Check that the chances mean what they say
5. Ask what a fee does to adoption speed
6. Back-test the fund
7. Cost and income per 1,000 visitors, and how Waivnest would earn
8. Export the model the website runs
""")

md("""
## 1. Load and check the data

On Kaggle, attach **PetFinder.my - AI Fur Good** with *Add Input*. The notebook finds the file that has an `AdoptionSpeed` column.

Without that file it builds **practice data** so every step still runs. The practice data is random. Its patterns were written by us, so scores on it show that the code works and say nothing about real pets. Every chart and the exported model carry the name of the data used.
""")
code('''
import glob, json, os, math, warnings, datetime
import numpy as np, pandas as pd, matplotlib.pyplot as plt, lightgbm as lgb
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import GroupKFold
from sklearn.metrics import roc_auc_score, brier_score_loss, log_loss

warnings.filterwarnings("ignore")
SEED = 7
rng = np.random.default_rng(SEED)
OUT = "/kaggle/working" if os.path.isdir("/kaggle/working") else "output"
os.makedirs(OUT, exist_ok=True)
GREEN, ROSE, GREY = "#004223", "#d2a08c", "#9aa79f"
plt.rcParams.update({"figure.figsize": (8, 4), "axes.spines.top": False, "axes.spines.right": False, "font.size": 11})

NEEDED = {"Type","Age","Gender","MaturitySize","FurLength","Breed1","Breed2","Health","Vaccinated","Dewormed",
          "Sterilized","Fee","PhotoAmt","Description","RescuerID","AdoptionSpeed"}

def find_real():
    for path in glob.glob("/kaggle/input/**/*.csv", recursive=True):
        try:
            if NEEDED <= set(pd.read_csv(path, nrows=1).columns):
                return path
        except Exception:
            pass

def practice(n=9000, rescuers=2400):
    """Random listings. The effects below are guesses written by us, not findings."""
    r = np.random.default_rng(SEED)
    rescuer = r.choice(rescuers, n, p=r.dirichlet(np.full(rescuers, .35)))
    cat = r.random(n) < .46
    age = np.clip(np.round(r.lognormal(1.5, 1.15, n)), 0, 180)
    health = r.choice([1, 2, 3], n, p=[.95, .043, .007])
    vac, dew = r.random(n) < .40, r.random(n) < .57
    ster = r.random(n) < np.clip(.06 + age / 90, 0, .7)
    asks = r.random(n) < .1 + .16 * vac + .05 * (age < 12)
    fee = np.where(asks, r.choice([20, 50, 80, 100, 150, 200, 250, 280, 300, 350, 500], n), 0)
    photos = np.clip(r.poisson(3.8, n), 0, 30)
    words = np.clip(r.lognormal(5.4, .9, n), 0, 4000).astype(int)
    size, coat, mixed = r.choice([1, 2, 3], n, p=[.23, .69, .08]), r.choice([1, 2, 3], n, p=[.59, .35, .06]), r.random(n) < .75
    habit = r.normal(0, .55, rescuers)[rescuer]
    slow = (.42*np.log1p(age) - .10*cat + .35*(health == 2) + .8*(health == 3) - .05*np.minimum(photos, 8)
            - .18*np.minimum(words, 600)/600 - .15*vac + .28*ster + .22*mixed - .22*(coat == 3) + .0011*fee + habit + r.logistic(0, .9, n))
    vocab = "kind calm shy playful garden flat child cat dog food walk sleep vet rescued street gentle loud young quiet friendly".split()
    story = [" ".join(r.choice(vocab, w // 4 + 1))[:w] for w in words]
    speed = np.digitize(slow, np.quantile(slow, [.027, .233, .503, .72]))
    return pd.DataFrame(dict(Type=np.where(cat, 2, 1), Age=age, Gender=r.choice([1, 2], n), MaturitySize=size, FurLength=coat,
        Breed1=np.where(mixed, 307, 141), Breed2=0, Health=health, Vaccinated=np.where(vac, 1, 2), Dewormed=np.where(dew, 1, 2),
        Sterilized=np.where(ster, 1, 2), Fee=fee, PhotoAmt=photos, Description=story, RescuerID=rescuer, AdoptionSpeed=speed))

REAL = find_real()
raw = pd.read_csv(REAL) if REAL else practice()
DATA = "PetFinder.my competition data" if REAL else "practice data, not real pets"
print("Data:", DATA)
print("Listings:", len(raw), " Rescuers:", raw.RescuerID.nunique())
print(raw.AdoptionSpeed.value_counts(normalize=True).sort_index().round(3).to_string())
''')

md("""
`AdoptionSpeed` runs from 0 (adopted the day it was listed) to 4 (not adopted after 100 days). A cover lasts 30 days, which matches the edge between classes 2 and 3. So the two questions are:

- **home30**: adopted within 30 days (`AdoptionSpeed` 0, 1 or 2)
- **wait100**: still waiting after 100 days (`AdoptionSpeed` 4)
""")
code('''
FEATURES = ["cat","age_months","male","size","coat","mixed","health","vaccinated","dewormed","sterilised","fee","photos","story_length"]

def features(d):
    return pd.DataFrame({
        "cat": (d.Type == 2).astype(int), "age_months": d.Age.astype(float), "male": (d.Gender == 1).astype(int),
        "size": d.MaturitySize.clip(1, 3), "coat": d.FurLength.clip(1, 3),
        "mixed": ((d.Breed1 == 307) | (d.Breed2 > 0)).astype(int), "health": d.Health.clip(1, 3),
        "vaccinated": (d.Vaccinated == 1).astype(int), "dewormed": (d.Dewormed == 1).astype(int),
        "sterilised": (d.Sterilized == 1).astype(int), "fee": d.Fee.astype(float),
        "photos": d.PhotoAmt.astype(float), "story_length": d.Description.fillna("").str.len().astype(float)})[FEATURES]

X, groups = features(raw), raw.RescuerID.to_numpy()
Y = {"home30": (raw.AdoptionSpeed <= 2).astype(int).to_numpy(), "wait100": (raw.AdoptionSpeed == 4).astype(int).to_numpy()}
assert X.notna().all().all()
print("Repeated listings (same facts, same rescuer):", int(X.assign(r=groups).duplicated().sum()))
X.describe().T[["mean", "min", "50%", "max"]].round(1)
''')

md("## 2. Look at who waits")
code('''
fig, ax = plt.subplots(1, 2, figsize=(11, 3.8))
bands = pd.cut(X.age_months, [-1, 3, 12, 36, 84, 400], labels=["0-3 m", "4-12 m", "1-3 y", "3-7 y", "7 y +"])
pd.Series(Y["wait100"]).groupby(bands, observed=False).mean().plot.bar(ax=ax[0], color=GREEN, rot=0, xlabel="Age", title="Still waiting after 100 days")
fees = pd.cut(X.fee, [-1, 0, 100, 200, 5000], labels=["No fee", "RM 1-100", "RM 101-200", "RM 201 +"])
pd.Series(Y["home30"]).groupby(fees, observed=False).mean().plot.bar(ax=ax[1], color=ROSE, rot=0, xlabel="Adoption fee", title="Adopted within 30 days")
for a in ax: a.yaxis.set_major_formatter(lambda v, _: f"{v:.0%}")
fig.suptitle(DATA, y=1.03, fontsize=9, color=GREY); plt.show()
''')

md("""
## 3. Predict, and test on rescuers the model never saw

One rescuer often posts many similar pets. If the same rescuer sits in both training and test, the score looks better than it is. So every fold keeps each rescuer on one side only.

Three models are compared: the average for everyone, a logistic regression, and boosted trees. Two common-sense rules apply: a higher fee may not raise the chance of a quick adoption, and more photos may not lower it. The trees are built with those rules. The logistic regression can be chosen only if its own weights agree with them.

**The rule for choosing, set before looking at the scores:** the model with the lowest log loss on unseen rescuers is the one the website runs, for each question separately. Log loss is used because the fund needs the chance itself to be right, not only the order.

Each model also gives a second answer: the chance for the same pet with no fee to pay. If covering a fee does bring more adoptions, more payouts fall due, and the fund has to be ready for that. This second chance is a safety margin. It is not evidence that covering a fee works. Section 5 looks at that question.
""")
code('''
FOLDS = list(GroupKFold(5).split(X, groups=groups))

def trees(head):
    sign = 1 if head == "home30" else -1
    rule = [0]*len(FEATURES); rule[FEATURES.index("fee")] = -sign; rule[FEATURES.index("photos")] = sign
    return lgb.LGBMClassifier(n_estimators=140, learning_rate=.045, num_leaves=12, min_child_samples=60, subsample=.8, subsample_freq=1,
                              colsample_bytree=.8, reg_lambda=5, monotone_constraints=rule, random_state=SEED, verbose=-1, n_jobs=2)

def logistic(): return make_pipeline(StandardScaler(), LogisticRegression(C=.5, max_iter=500))
def logx(d): return d.assign(age_months=np.log1p(d.age_months), fee=np.log1p(d.fee), story_length=np.log1p(d.story_length), photos=np.log1p(d.photos))

MAX_COVER = 350
XC = X.assign(fee=(X.fee - MAX_COVER).clip(lower=0))     # the same pets with the fee covered

def obeys(m, head):
    w = dict(zip(FEATURES, m[-1].coef_[0])); sign = 1 if head == "home30" else -1
    return sign*w["fee"] <= 0 and sign*w["photos"] >= 0

raw_score, raw_cover, table, best = {}, {}, [], {}
for head, y in Y.items():
    p = {k: np.zeros(len(y)) for k in ["average", "logistic", "trees"]}; c = {k: np.zeros(len(y)) for k in ["logistic", "trees"]}; fair = True
    for tr, te in FOLDS:
        p["average"][te] = y[tr].mean()
        m = logistic().fit(logx(X.iloc[tr]), y[tr]); fair &= obeys(m, head)
        p["logistic"][te], c["logistic"][te] = (m.predict_proba(logx(d.iloc[te]))[:, 1] for d in (X, XC))
        m = trees(head).fit(X.iloc[tr], y[tr])
        p["trees"][te], c["trees"][te] = (m.predict_proba(d.iloc[te])[:, 1] for d in (X, XC))
    allowed = ["trees"] + (["logistic"] if fair else [])
    best[head] = min(allowed, key=lambda k: log_loss(y, p[k]))
    raw_score[head], raw_cover[head] = p, c[best[head]]
    for name, q in p.items():
        table.append(dict(question=head, model=name, AUC=.5 if name == "average" else roc_auc_score(y, q), Brier=brier_score_loss(y, q), log_loss=log_loss(y, q), chosen="yes" if name == best[head] else ""))
scores = pd.DataFrame(table).round(4); print(DATA); print("Chosen:", best); scores
''')

md("""
### Do the words of the story help?

The model uses the length of the story, not what it says. This checks whether the words would add anything, with the same split by rescuer. If log loss falls by more than 0.005, the words are worth adding to the website. On practice data the stories are random words, so no gain is the right answer.
""")
code('''
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.decomposition import TruncatedSVD
words, facts_only, with_words = raw.Description.fillna("").to_numpy(), np.zeros(len(X)), np.zeros(len(X))
y = Y["home30"]; base_x = StandardScaler().fit_transform(logx(X))
for tr, te in FOLDS:
    text = make_pipeline(TfidfVectorizer(min_df=10, max_features=4000, sublinear_tf=True), TruncatedSVD(16, random_state=SEED), StandardScaler()).fit(words[tr])
    A, B = (np.hstack([base_x[i], text.transform(words[i])]) for i in (tr, te))
    facts_only[te] = LogisticRegression(C=.5, max_iter=500).fit(base_x[tr], y[tr]).predict_proba(base_x[te])[:, 1]
    with_words[te] = LogisticRegression(C=.05, max_iter=500).fit(A, y[tr]).predict_proba(B)[:, 1]
gain = log_loss(y, facts_only) - log_loss(y, with_words)
print(DATA); print(f"Log loss with facts only {log_loss(y, facts_only):.4f}, with words {log_loss(y, with_words):.4f}. Gain {gain:+.4f}:", "worth adding" if gain > .005 else "not worth adding")
''')

md("""
## 4. Do the chances mean what they say?

The fund uses the chance itself, not just the order. If the model says 40%, about 40 in 100 such pets should be adopted. The scores are corrected with a two-number adjustment, fitted on other rescuers' pets, then checked in ten groups.
""")
code('''
logit = lambda p: np.log(np.clip(p, 1e-6, 1-1e-6) / (1 - np.clip(p, 1e-6, 1-1e-6)))
expit = lambda z: 1 / (1 + np.exp(-z))

def fit_adjust(p, y):
    m = LogisticRegression(C=1e6).fit(logit(p).reshape(-1, 1), y); return float(m.coef_[0, 0]), float(m.intercept_[0])

calibrated, covered, adjust = {}, {}, {}
for head, y in Y.items():
    p, c, q, k = raw_score[head][best[head]], raw_cover[head], np.zeros(len(y)), np.zeros(len(y))
    for tr, te in FOLDS:
        a, b = fit_adjust(p[tr], y[tr]); q[te], k[te] = expit(a*logit(p[te]) + b), expit(a*logit(c[te]) + b)
    calibrated[head], covered[head], adjust[head] = q, k, fit_adjust(p, y)
covered["home30"] = np.maximum(covered["home30"], calibrated["home30"])   # covering a fee never counts as making an adoption less likely
paid = X.fee > 0
print(f"Average chance of a home in 30 days, pets with a fee: {calibrated['home30'][paid].mean():.1%} as listed, {covered['home30'][paid].mean():.1%} used by the fund as a margin")

def curve(p, y, k=10):
    order = np.array_split(np.argsort(p), k)
    return [dict(predicted=float(p[i].mean()), actual=float(y[i].mean()), n=len(i)) for i in order]

def error(p, y): return sum(c["n"]*abs(c["predicted"]-c["actual"]) for c in curve(p, y)) / len(y)

def interval(p, y, stat, rounds=200):
    ids = pd.Series(np.arange(len(y))).groupby(groups).apply(np.array).to_list(); r = np.random.default_rng(SEED); vals = []
    for _ in range(rounds):
        i = np.concatenate([ids[j] for j in r.integers(0, len(ids), len(ids))]); vals.append(stat(y[i], p[i]))
    return np.percentile(vals, [2.5, 97.5])

METRICS = {}
fig, ax = plt.subplots(1, 2, figsize=(10, 4))
for a, (head, y) in zip(ax, Y.items()):
    c = curve(calibrated[head], y); a.plot([0, 1], [0, 1], color=GREY, lw=1); a.plot([k["predicted"] for k in c], [k["actual"] for k in c], "o-", color=GREEN)
    a.set(title=head, xlabel="Chance given", ylabel="Share that happened", xlim=(0, 1), ylim=(0, 1))
    lo, hi = interval(calibrated[head], y, roc_auc_score)
    METRICS |= {f"{head}_auc": roc_auc_score(y, calibrated[head]), f"{head}_auc_low": lo, f"{head}_auc_high": hi,
                f"{head}_brier": brier_score_loss(y, calibrated[head]), f"{head}_brier_average": brier_score_loss(y, raw_score[head]["average"]), f"{head}_error": error(calibrated[head], y)}
fig.suptitle(DATA, fontsize=9, color=GREY); plt.show()
print(json.dumps({k: round(v, 4) for k, v in METRICS.items()}, indent=1))
''')

md("### Where it is weaker\nA single score can hide groups the model serves badly, so the same checks run on each group.")
code('''
y, p = Y["home30"], calibrated["home30"]
cuts = {"dogs": X.cat == 0, "cats": X.cat == 1, "under 1 year": X.age_months < 12, "1 to 7 years": X.age_months.between(12, 84), "over 7 years": X.age_months > 84,
        "no fee": X.fee == 0, "has a fee": X.fee > 0, "health issue": X.health > 1, "one photo or none": X.photos <= 1}
pd.DataFrame([dict(group=k, pets=int(m.sum()), really_adopted=y[m].mean(), chance_given=p[m].mean(), AUC=roc_auc_score(y[m], p[m]) if len(set(y[m])) > 1 else np.nan)
              for k, m in cuts.items() if m.sum() > 30]).round(3)
''')

md("""
## 5. What does a fee do to adoption speed?

Pets with a fee differ from pets without one, so comparing the two groups directly is misleading. This step predicts both the outcome and the chance of having a fee, then combines the two (a doubly robust estimate). Pets that could only ever be in one group are left out.

It is still an estimate from past listings, not an experiment. A trait missing from the data, such as pedigree papers, could move it. The last line says how strong such a hidden trait would have to be to explain the result away.

**On the competition data** (14,988 comparable pets) the gap is +2.0 points in favour of pets without a fee, with a 95% range from -2.0 to +5.8. Zero is inside that range. So this data does not show that covering a fee speeds up adoption, and Waivnest does not claim that it does.
""")
code('''
W = X.drop(columns="fee"); t = (X.fee > 0).astype(int).to_numpy(); y = Y["home30"]
small = lambda: lgb.LGBMClassifier(n_estimators=90, learning_rate=.05, num_leaves=8, min_child_samples=60, reg_lambda=5, random_state=SEED, verbose=-1, n_jobs=2)
e, m0, m1 = (np.zeros(len(y)) for _ in range(3))
for tr, te in FOLDS:
    e[te] = small().fit(W.iloc[tr], t[tr]).predict_proba(W.iloc[te])[:, 1]
    for arm, m in ((0, m0), (1, m1)):
        k = tr[t[tr] == arm]; m[te] = small().fit(W.iloc[k], y[k]).predict_proba(W.iloc[te])[:, 1]
keep = (e > .05) & (e < .95)
score = (m0 - m1) + (1-t)*(y-m0)/(1-e) - t*(y-m1)/e
score = pd.Series(score[keep]); by = score.groupby(groups[keep]).agg(["sum", "size"])
effect = score.mean(); r = np.random.default_rng(SEED)
boot = [by.iloc[r.integers(0, len(by), len(by))].sum().pipe(lambda s: s["sum"]/s["size"]) for _ in range(1000)]
lo, hi = np.percentile(boot, [2.5, 97.5]); base = m1[keep].mean(); rr = max((base+effect)/base, 1e-6); rr = max(rr, 1/rr)
FEE = dict(effect=float(effect), low=float(lo), high=float(hi), simple_gap=float(y[t == 0].mean() - y[t == 1].mean()), pets=int(keep.sum()), hidden_trait=float(rr + math.sqrt(rr*(rr-1))))
print(DATA)
print(f"Simple gap, no fee minus fee: {FEE['simple_gap']:+.1%}")
print(f"After adjusting:              {effect:+.1%}  (95% range {lo:+.1%} to {hi:+.1%}) on {keep.sum()} comparable pets")
print("Zero is inside the range, so this data does not show that a fee slows adoption or that covering one speeds it up." if lo <= 0 <= hi else "Zero is outside the range. It is still a pattern in past listings, not proof.")
print(f"A hidden trait would need to be {FEE['hidden_trait']:.1f} times as common in one group, and as strong on adoption, to explain this away.")
''')

md("""
## 6. Back-test the fund

`cash_needed` works out the exact spread of total payouts for a set of covers, then finds the sum that is enough 99 times in 100. Two safety margins sit on top: every chance is raised by a tenth, and one month in five is treated as unusually busy.

The test uses only pets the model did not train on. Each round draws a random fund and a random set of pets that have a fee, and opens covers. Then it counts the pets that were adopted within 30 days.

Those records come from pets whose adopters paid the fee themselves. Covering the fee may or may not send more of them home. To be safe, the test adds the extra adoptions that the model allows for, and then runs again with that extra **doubled**. The fund is sized with the higher chance, never the listed one.

Three ways of giving are compared with the same money:

- **Grant**: pay each fee straight away, adopted or not
- **Full backing**: pay on adoption, and never promise more than the cash held
- **Waivnest**: pay on adoption, and promise more while staying 99% safe
""")
code('''
RULES = dict(confidence=.99, max_stretch=2.0, stress=1.1, busy_share=.2, busy_lift=1.3, max_cover=MAX_COVER, step=10)

def spread(amounts, chances, lift):
    units = [math.ceil(a / RULES["step"]) for a in amounts]; d = np.zeros(sum(units) + 1); d[0] = 1
    for u, c in zip(units, chances):
        c = min(1, c*lift); moved = np.zeros_like(d); moved[u:] = d[:len(d)-u]; d = d*(1-c) + moved*c
    return d

def cash_needed(amounts, chances):
    if not len(amounts): return 0
    mix = (1-RULES["busy_share"])*spread(amounts, chances, RULES["stress"]) + RULES["busy_share"]*spread(amounts, chances, RULES["stress"]*RULES["busy_lift"])
    return int(np.argmax(np.cumsum(mix) >= RULES["confidence"] - 1e-12)) * RULES["step"]

pool = np.where(X.fee > 0)[0]
def month(cash, r, effect):
    want = r.choice(pool, 60, replace=False); want = want[np.argsort(-calibrated["wait100"][want])]
    fee, chance = np.minimum(X.fee.to_numpy()[want], RULES["max_cover"]), covered["home30"][want]
    listed = calibrated["home30"][want]; extra = np.clip(effect*(chance - listed)/(1 - listed), 0, 1)
    home = np.maximum(Y["home30"][want], r.random(len(want)) < extra)
    out = {}
    for plan in ("Grant", "Full backing", "Waivnest"):
        pick = []
        for i in range(len(want)):
            trial = pick + [i]; promised = fee[trial].sum()
            if promised <= cash or (plan == "Waivnest" and promised <= cash*RULES["max_stretch"] and cash_needed(fee[trial], chance[trial]) <= cash): pick = trial
        due = (fee[pick]*home[pick]).sum(); spent = fee[pick].sum() if plan == "Grant" else due
        out[plan] = dict(covers=len(pick), promised=fee[pick].sum(), homes=home[pick].sum(), spent=spent, short=float(due > cash))
    return out

def run(effect, months=400):
    r = np.random.default_rng(SEED); rounds = []
    for _ in range(months):
        cash = int(r.choice([500, 1000, 2000, 5000]))
        for plan, v in month(cash, r, effect).items(): rounds.append(dict(plan=plan, cash=cash, **v))
    return pd.DataFrame(rounds)
rounds, doubled = run(1), run(2)
summary = rounds.groupby("plan").agg(covers=("covers", "sum"), homes=("homes", "sum"), promised=("promised", "sum"), spent=("spent", "sum"), cash=("cash", "sum"), months_short=("short", "mean"))
summary["pets covered per RM 1,000 held"] = 1000*summary.covers/summary.cash
summary["RM spent per adoption"] = summary.spent/summary.homes
summary["promised per RM held"] = summary.promised/summary.cash
summary["months_short, effect doubled"] = doubled.groupby("plan").short.mean()
BACKTEST = dict(months=400, typical_fee=float(np.minimum(X.fee[paid], MAX_COVER).mean()), typical_chance=float(covered["home30"][paid].mean()), stretch=float(summary.loc["Waivnest", "promised per RM held"]), months_short=float(summary.loc["Waivnest", "months_short"]),
                months_short_doubled=float(summary.loc["Waivnest", "months_short, effect doubled"]),
                grant_cost=float(summary.loc["Grant", "RM spent per adoption"]), cover_cost=float(summary.loc["Waivnest", "RM spent per adoption"]))
print(DATA); summary[["pets covered per RM 1,000 held", "promised per RM held", "RM spent per adoption", "months_short", "months_short, effect doubled"]].round(3)
''')
md("""
`months_short` is the share of months in which the cash held was not enough on the day. The target is 1% or less. When it happens, no rescuer loses the fee: the unpaid part is first in line for the next gift.

**On the competition data** Waivnest promised RM 1.26 for each ringgit held and ran short in 2 of 400 months, with the extra adoptions doubled or not. It spent RM 111 for each covered pet that went home. Paying every fee in advance spent RM 243. Most of those pets might have gone home anyway: this is what a donor's money pays for, not the price of causing an adoption.

The website applies one more rule. With real money it promises no more than it holds, unless the organisation that holds the fund turns that on. The listings behind this test are years old.
""")

md("""
## 7. Cost and income per 1,000 active visitors

Running costs come from the published prices of the services used. Income depends on how many visitors give, which nobody can know before launch, so three cases are shown and labelled as assumptions.
""")
code('''
visitors, gift = 1000, 100   # RM 100 average gift, an assumption
cases = {"low": .003, "middle": .01, "high": .025}
card_fee = lambda g: .03*g + 1.00                    # Stripe Malaysia list price for local cards: 3% + RM 1.00
hosting = {"free plans (up to limits)": 0.0, "paid plans, spread over 10,000 visitors a month": (20 + 25) * 4.2 / 10}
rows = []
for name, share in cases.items():
    n = visitors*share; income = n*gift
    for plan, cost in hosting.items():
        rows.append(dict(case=name, share_giving=share, gifts=n, given=income, card_fees=n*card_fee(gift), hosting=cost, reaches_pets=income - n*card_fee(gift) - cost, hosting_plan=plan))
print("Prediction cost per visitor: RM 0. The model is a small file that runs inside the website."); pd.DataFrame(rows).round(2)
''')

md("""
### How Waivnest would earn: a plan

Donors and rescuers never pay Waivnest. The plan is that pet brands do.

A brand promises the fees for a number of pets. When one goes home, the brand pays the rescuer the whole fee, then pays Waivnest 10% on top. If a pet does not go home, the brand pays nothing and Waivnest earns nothing. The brand gets a public page and a record anyone can check. It cannot choose adopters or see their details.

This is a plan. No brand has joined, and nothing is charged today. The PetFinder.my listings are for non-commercial use, so charging waits for permission or a model trained on other data.

The table is arithmetic on an example, not a forecast.
""")
code('''
fee, service = 180, .10      # an example fee, and the planned service fee
plan = pd.DataFrame([dict(pets_promised=100, went_home=h, rescuers_get=h*fee, waivnest_gets=round(h*fee*service), brand_pays=h*fee + round(h*fee*service)) for h in (0, 50, 100)])
assert (plan.brand_pays == plan.rescuers_get + plan.waivnest_gets).all() and plan.brand_pays.iloc[-1] == 19800
print(f"Example: 100 pets go home at RM {fee} each. Rescuers get RM {plan.rescuers_get.iloc[-1]:,}, Waivnest gets RM {plan.waivnest_gets.iloc[-1]:,}, and the brand pays RM {plan.brand_pays.iloc[-1]:,}."); plan
''')

md("## 8. Export the model the website runs\nThe chosen models are trained on every listing and saved as plain numbers, with no listing, photo or rescuer in the file. The website reads the same file, and a test checks that both give the same answers.")
code('''
def flatten(tree):
    f, t, l, r, v = [], [], [], [], []
    def walk(n):
        i = len(f)
        for c in (f, t, l, r, v): c.append(0)
        if "leaf_value" in n: f[i], v[i] = -1, round(n["leaf_value"], 6)
        else:
            f[i], t[i] = n["split_feature"], float(n["threshold"]); l[i] = walk(n["left_child"]); r[i] = walk(n["right_child"])
        return i
    walk(tree["tree_structure"]); return dict(f=f, t=t, l=l, r=r, v=v)

LOGGED = [FEATURES.index(f) for f in ("age_months", "fee", "photos", "story_length")]
def export(kind, head, y):
    if kind == "trees":
        m = trees(head).fit(X, y); out = dict(kind="trees", base=0.0, trees=[flatten(k) for k in m.booster_.dump_model()["tree_info"]]); ask = lambda d: m.predict_proba(d)[:, 1]
    else:
        m = logistic().fit(logx(X), y); weights = m[-1].coef_[0] / m[0].scale_
        out = dict(kind="linear", base=float(m[-1].intercept_[0] - (weights*m[0].mean_).sum()), weights=[float(w) for w in weights], logged=LOGGED); ask = lambda d: m.predict_proba(logx(d))[:, 1]
    a, b = fit_adjust(raw_score[head][kind], y)
    return dict(out, a=a, b=b), lambda d: expit(a*logit(ask(d)) + b)

both = {h: {k: export(k, h, y) for k in ("trees", "logistic")} for h, y in Y.items()}
heads = {h: both[h][best[h]][0] for h in Y}

stamp = datetime.date.today().isoformat()
model = dict(version=("petfinder-" if REAL else "starter-") + stamp + "-2", chosen=best, trainedOn="petfinder" if REAL else "starter", trainedAt=stamp, rows=len(X), features=FEATURES,
             metrics={k: round(float(v), 4) for k, v in (METRICS | {f"fee_{k}": v for k, v in FEE.items()} | {f"fund_{k}": v for k, v in BACKTEST.items()}).items()},
             curve=[{k: round(v, 4) for k, v in c.items()} for c in curve(calibrated["home30"], Y["home30"])], heads=heads)
json.dump(model, open(f"{OUT}/model.json", "w"), separators=(",", ":"))

def by_hand(m, row):
    s = m["base"]
    if m["kind"] == "linear":
        s += sum(w*(math.log1p(v) if i in m["logged"] else v) for i, (w, v) in enumerate(zip(m["weights"], row)))
    else:
        for k in m["trees"]:
            i = 0
            while k["f"][i] >= 0: i = k["l"][i] if row[k["f"][i]] <= k["t"][i] else k["r"][i]
            s += k["v"][i]
    return expit(m["a"]*s + m["b"])

r = np.random.default_rng(1)
rows = [[int(r.integers(0, 2)), int(r.integers(0, 140)), int(r.integers(0, 2)), int(r.integers(1, 4)), int(r.integers(1, 4)), int(r.integers(0, 2)), int(r.integers(1, 4)), *map(int, r.integers(0, 2, 3)), int(r.choice([0, 50, 150, 280, 350])), int(r.integers(0, 12)), int(r.integers(0, 1500))] for _ in range(60)]
frame = pd.DataFrame(rows, columns=FEATURES)
answers = {h: {k: ask(frame) for k, (_, ask) in kinds.items()} for h, kinds in both.items()}
gap = max(abs(by_hand(both[h][k][0], row) - answers[h][k][i]) for h in Y for k in ("trees", "logistic") for i, row in enumerate(rows))
assert gap < 1e-4, gap
funds = []
for _ in range(25):
    n = int(r.integers(1, 14)); a = [int(v) for v in r.choice([50, 80, 150, 280, 350], n)]; c = [round(float(v), 3) for v in r.uniform(.05, .8, n)]
    funds.append(dict(amounts=a, chances=c, needed=cash_needed(a, c)))
spare = {h: next(k for k in ("trees", "logistic") if k != best[h]) for h in Y}      # the model not chosen, so the website's reader is tested on both kinds
json.dump(dict(rows=rows, **{h: [float(v) for v in answers[h][best[h]]] for h in Y}, spare={h: dict(model=both[h][k][0], answers=[float(v) for v in answers[h][k]]) for h, k in spare.items()}, funds=funds), open(f"{OUT}/parity.json", "w"), separators=(",", ":"))
print("Saved model.json and parity.json. Largest gap between the exported files and the models:", f"{gap:.1e}")
''')
md("""
## 9. How many pairs a real trial needs

Old listings cannot say whether a promised fee brings an adoption sooner. The website has a public trial that can. A rescuer enters two similar pets, a donor promises one fee for the two, and a public random number picks which pet gets it. This was planned before the first draw, so the number of pairs is worked out here first.

We make pretend pairs from the listings the way the website makes them: the same kind of pet, with chances within 10 points of each other. Then we give one pet of each pair an extra chance and count how often the trial would notice.
""")
code('''
def trial(pairs, extra, tries=2000, seed=3):
    r = np.random.default_rng(seed)
    p, y, kind = np.asarray(calibrated["home30"]), np.asarray(Y["home30"]).astype(float), np.asarray(X["cat"])
    order = np.lexsort((p, kind)); one, two = order[:-1], order[1:]                          # neighbours in chance, one kind at a time
    fine = (kind[one] == kind[two]) & (np.abs(p[one] - p[two]) <= .1); one, two = one[fine], two[fine]
    pick = r.integers(0, len(one), (tries, pairs))
    lift = extra / max(1e-9, 1 - y.mean())
    covered = np.maximum(y[one][pick], r.random(pick.shape) < lift); gap = covered - y[two][pick]
    return float((gap.mean(1) - 1.96*gap.std(1, ddof=1)/np.sqrt(pairs) > 0).mean())

table = pd.DataFrame({f"{n} pairs": [f"{trial(n, e/100):.0%}" for e in (0, 5, 10, 14, 20)] for n in (50, 100, 200, 400)}, index=[f"{e} points more adoptions" for e in (0, 5, 10, 14, 20)])
print("How often the trial would show the effect:"); display(table)
''')
md("The website reads its answer once, after 200 pairs. The row with 14 points shows what that size can find. Section 5 allows an effect of about 6 points at most, and 200 pairs would usually miss one that small. The website says so: this trial can find a large effect or rule one out.")
md("""
## What this does not show

- The records say when a pet was adopted, not why. Nothing here shows that covering a fee causes an adoption, and section 5 found no clear effect. A live trial that covers some pets and not others, chosen at random, would. The website has one, and it has no real pairs yet.
- The fund test adds extra adoptions from the model as a margin, because no record of covered pets exists yet. Doubling them is a check, not a measurement.
- The photo itself is not used, only how many there are.
- The listings are several years old. Retrain on recent ones before real money depends on the model.
- Pets adopted in the same month are treated as mostly independent. The busy-month margin is there because that is not quite true.

Data credit: PetFinder.my. Code: MIT. Text: CC BY 4.0.
""")

nb = nbf.v4.new_notebook(cells=cells, metadata={"kernelspec": {"display_name": "Python 3", "language": "python", "name": "python3"}, "language_info": {"name": "python"}})
for i, c in enumerate(nb.cells): c["id"] = f"cell-{i:02d}"
if "--run" in sys.argv:
    from nbclient import NotebookClient
    NotebookClient(nb, timeout=600).execute()
nbf.write(nb, "waivnest.ipynb")
print("waivnest.ipynb written,", len(cells), "cells")
