# Notebook

`waivnest.ipynb` compares three models on rescuers they never saw, chooses one by a rule set in advance, checks the chances, estimates what a fee does, back-tests the fund, works out how many pairs a real trial needs and writes the file the website runs.

## Run it on Kaggle with the real data

1. Join [the competition](https://www.kaggle.com/competitions/petfinder-ai-fur-good) and accept its rules.
2. **Create > New Notebook > File > Import Notebook**, and choose `waivnest.ipynb`.
3. **Add Input**, then add the competition data. The notebook finds the right file by its columns.
4. **Save Version > Save & Run All (Commit)**. It takes a few minutes and needs no GPU.
5. On the saved version, open the **Output** tab and download `model.json` and `parity.json`.
6. Copy them to `app/src/lib/model.json` and `app/tests/parity.json`, then run `npm test`. The website recalculates every estimate by itself.

## Results on the real data

Run on Kaggle on 27 Dec 2026 with the 14,993 listings of the competition. The text of the notebook has been corrected since then, a section on the size of a trial was added at the end, and section 7 now has the plan for how Waivnest would earn. The other calculations have not changed, so import it again and save a new version before the Kaggle notebook is made public. The full numbers are in `output/model.json`.

| | Adopted within 30 days | Still waiting after 100 days |
|---|---|---|
| Model chosen | Boosted trees | Boosted trees |
| AUC, 95% range | 0.675 (0.660 to 0.692) | 0.716 (0.702 to 0.728) |
| Brier score, and that of the plain average | 0.227, 0.250 | 0.177, 0.202 |
| Average gap between the chance given and what happened | 0.8 points | 1.0 points |

![Left: pets under four months were the least likely to still be waiting after 100 days, 18%, against 33% to 43% for older pets. Right: about half the pets were adopted within 30 days, whatever the fee](output/who-waits.png)

![The chances the model gave against the share that happened, in ten groups. Both lines follow the diagonal](output/chances.png)

**A fee and adoption.** Among 14,988 comparable pets, those without a fee were adopted within 30 days 2.0 points more often, with a 95% range from 2.0 points less to 5.8 points more. Zero is inside the range, so the data does not show that covering a fee speeds up an adoption.

**The fund.** In 400 simulated months on pets the model had not trained on, it promised RM 1.26 for each ringgit held and ran short in 2 months. It spent RM 111 for each covered pet that went home, against RM 243 when every fee is paid in advance.

## Run it here

```bash
python -m pip install -r requirements.txt
python build.py --run
```

Without the competition file it uses **practice data**: 9,000 random listings with patterns we wrote. Scores on practice data show that the code works and say nothing about real pets.

The notebook is written in `build.py` so that changes can be reviewed as plain text. `waivnest.ipynb` is kept here without results, so that practice results are never mistaken for real ones. No competition listing is in this repository. Data credit: PetFinder.my.
