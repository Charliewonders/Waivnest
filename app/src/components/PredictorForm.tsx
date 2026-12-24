import { useState } from 'react';
import type { ListingInput } from '../domain/types';
import { bandLabel } from './ListingCard';

export interface PredictorResult {
  pLongStay: number;
  band: string;
  reasons: string[];
  modelVersion: string;
  demo: boolean;
}

interface PredictorFormProps {
  onPredict: (input: ListingInput) => void;
  result?: PredictorResult | null;
}

const INITIAL: ListingInput = {
  species: 'Dog', ageMonths: 36, gender: 'Female', feeMYR: 150,
  health: 'Healthy', vaccinated: true, dewormed: true, sterilised: false,
  photoCount: 3, descriptionLength: 240,
};

/**
 * Fresh-input test for the demo model. The form sits beside its result,
 * which is written as a receipt. The result is a band with reasons,
 * never a precise percentage, because nothing has validated it yet.
 */
export default function PredictorForm({ onPredict, result }: PredictorFormProps) {
  const [input, setInput] = useState<ListingInput>(INITIAL);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = <K extends keyof ListingInput>(key: K, value: ListingInput[K]) =>
    setInput((prev) => ({ ...prev, [key]: value }));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    const next: Record<string, string> = {};
    if (!Number.isFinite(input.ageMonths) || input.ageMonths < 0 || input.ageMonths > 360)
      next.ageMonths = 'Age must be between 0 and 360 months.';
    if (!Number.isFinite(input.feeMYR) || input.feeMYR < 0 || input.feeMYR > 10000)
      next.feeMYR = 'Fee must be between RM 0 and RM 10,000. RM 0 means no fee to cover.';
    if (!Number.isFinite(input.photoCount) || input.photoCount < 0 || input.photoCount > 30)
      next.photoCount = 'Photo count must be between 0 and 30.';
    if (!Number.isFinite(input.descriptionLength) || input.descriptionLength < 0 ||
      input.descriptionLength > 10000)
      next.descriptionLength = 'Description length must be between 0 and 10,000 characters.';
    setErrors(next);
    if (Object.keys(next).length === 0) onPredict(input);
  };

  const numberField = (
    key: 'ageMonths' | 'feeMYR' | 'photoCount' | 'descriptionLength',
    label: string, hint: string,
  ) => (
    <div className="field">
      <label htmlFor={`predict-${key}`}>{label}</label>
      <input id={`predict-${key}`} type="number" inputMode="numeric" min={0}
        value={Number.isFinite(input[key]) ? input[key] : ''}
        aria-invalid={Boolean(errors[key]) || undefined}
        aria-describedby={errors[key] ? `predict-${key}-error` : undefined}
        onChange={(e) => set(key, Number(e.target.value))} />
      <p className="hint">{hint}</p>
      {errors[key] ? (
        <p className="field-error" id={`predict-${key}-error`} role="alert">{errors[key]}</p>
      ) : null}
    </div>
  );

  return (
    <section className="section" aria-labelledby="predictor-heading">
      <div className="split">
        <div>
          <p className="label">Fresh-input test</p>
          <h2 id="predictor-heading">Try the long-stay estimator</h2>
          <p className="muted">
            Enter a listing the model has never seen. It places the animal in
            a long-stay band and gives its reasons in plain words. This
            predicts waiting. It does not prove a waiver causes an adoption.
          </p>
          <form onSubmit={submit} noValidate>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="predict-species">Species</label>
                <select id="predict-species" value={input.species}
                  onChange={(e) => set('species', e.target.value as ListingInput['species'])}>
                  <option value="Dog">Dog</option>
                  <option value="Cat">Cat</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="predict-gender">Gender</label>
                <select id="predict-gender" value={input.gender}
                  onChange={(e) => set('gender', e.target.value as ListingInput['gender'])}>
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                </select>
              </div>
              {numberField('ageMonths', 'Age (months)', 'For example, 36 means three years old.')}
              {numberField('feeMYR', 'Adoption fee (MYR)',
                'Waivers cover the listed fee up to the fund cap. Above that, cover is partial and labelled.')}
              <div className="field">
                <label htmlFor="predict-health">Health</label>
                <select id="predict-health" value={input.health}
                  onChange={(e) => set('health', e.target.value as ListingInput['health'])}>
                  <option value="Healthy">Healthy</option>
                  <option value="Minor">Minor condition</option>
                  <option value="Serious">Serious condition</option>
                </select>
              </div>
              {numberField('photoCount', 'Number of photos', 'Photos on the listing, 0 to 30.')}
              {numberField('descriptionLength', 'Description length (characters)',
                'Length of the listing description text.')}
            </div>
            <div className="check-row">
              {([['vaccinated', 'Vaccinated'], ['dewormed', 'Dewormed'],
                ['sterilised', 'Sterilised']] as const).map(([key, label]) => (
                <label key={key} htmlFor={`predict-${key}`}>
                  <input id={`predict-${key}`} type="checkbox" checked={input[key]}
                    onChange={(e) => set(key, e.target.checked)} />
                  {label}
                </label>
              ))}
            </div>
            <button type="submit" className="btn btn-secondary">Estimate the wait</button>
          </form>
        </div>

        <aside className="result-sheet" aria-live="polite" aria-label="Estimator result">
          <p className="label">Estimator receipt</p>
          {result ? (
            <>
              <p className="result-score">{bandLabel(result.band, result.pLongStay)}</p>
              <p>
                This animal sits in that band in the demo ranking. A band is
                all the demo model can honestly claim. No accuracy figure
                exists yet, so no precise percentage is shown.
              </p>
              {result.reasons.length > 0 ? (
                <>
                  <h4>Why, in plain words</h4>
                  <ul>
                    {result.reasons.map((reason) => <li key={reason}>{reason}</li>)}
                  </ul>
                </>
              ) : null}
              <p className="small muted">
                {result.demo ? 'Demo model, shown for this sandbox. ' : ''}
                Model version {result.modelVersion}. Notebook validation and
                a notebook-to-web parity check are planned before any
                accuracy claim is made.
              </p>
            </>
          ) : (
            <p className="muted">
              No estimate yet. Fill in the form and the result will be
              written here, with its reasons.
            </p>
          )}
        </aside>
      </div>
    </section>
  );
}
