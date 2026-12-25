# Notebook

`waivnest.ipynb` compares three models on rescuers they never saw, chooses one by a rule set in advance, checks the chances, estimates what a fee does, back-tests the fund and writes the file the website runs.

## Run it on Kaggle with the real data

1. Join [the competition](https://www.kaggle.com/competitions/petfinder-ai-fur-good) and accept its rules.
2. **Create > New Notebook > File > Import Notebook**, and choose `waivnest.ipynb`.
3. **Add Input**, then add the competition data. The notebook finds the right file by its columns.
4. **Run All**. It takes a few minutes and needs no GPU.
5. Under **Output**, download `model.json` and `parity.json`.
6. Copy them to `app/src/lib/model.json` and `app/tests/parity.json`, then run `npm test`. The website recalculates every estimate by itself.

## Run it here

```bash
python -m pip install -r requirements.txt
python build.py --run
```

Without the competition file it uses **practice data**: 9,000 random listings with patterns we wrote. Scores on practice data show that the code works and say nothing about real pets. The version in this repository was run on practice data.

The notebook is written in `build.py` so that changes can be reviewed as plain text. No competition data is in this repository.
