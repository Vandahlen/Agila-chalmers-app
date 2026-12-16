import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { ThemeProvider, colors } from 'kar-ui-kit';
import QuestionInput from './QuestionInput';
import { I18nProvider } from '../i18n/I18nContext';
import { Question, localizeQuestion } from '../types/evaluation';

const SCALE_QUESTION: Question = {
  id: 'q1',
  order_index: 1,
  question_text: 'How was your week?',
  question_type: 'scale',
  scale_min: 1,
  scale_max: 5,
};

let activeRenderer: ReactTestRenderer.ReactTestRenderer | undefined;

afterEach(() => {
  ReactTestRenderer.act(() => {
    activeRenderer?.unmount();
  });
  activeRenderer = undefined;
});

function render(section: 'hem' | 'mat' | 'event' | 'extra') {
  ReactTestRenderer.act(() => {
    activeRenderer = ReactTestRenderer.create(
      <ThemeProvider section={section}>
        <I18nProvider>
          <QuestionInput
            question={SCALE_QUESTION}
            value={3}
            onChange={() => {}}
          />
        </I18nProvider>
      </ThemeProvider>,
    );
  });
  return activeRenderer!;
}

test('selected scale pill uses the section accent, not hardcoded blue', () => {
  const output = JSON.stringify(render('mat').toJSON());
  expect(output).toContain(colors.gron);
  expect(output).not.toContain(colors.bla);
});

test('the same component is blue under the hem section', () => {
  const output = JSON.stringify(render('hem').toJSON());
  expect(output).toContain(colors.bla);
});

test('English text where translated, Swedish otherwise; options keep their Swedish value', () => {
  const q: Question = {
    id: 'q3', order_index: 3, question_type: 'single_choice',
    question_text: 'Hur många timmar?', question_text_en: 'How many hours?',
    helper_text: 'Ungefär', options: ['0–5', 'Mer än 20'], options_en: ['0–5', 'More than 20'],
  };
  const en = localizeQuestion(q, 'en');
  expect([en.text, en.helper]).toEqual(['How many hours?', 'Ungefär']); // no English helper
  expect(q.options!.map(en.optionLabel)).toEqual(['0–5', 'More than 20']);
  const sv = localizeQuestion(q, 'sv');
  expect([sv.text, sv.optionLabel('Mer än 20', 1)]).toEqual(['Hur många timmar?', 'Mer än 20']);
  expect(localizeQuestion({ ...q, options_en: null }, 'en').optionLabel('Mer än 20', 1)).toBe('Mer än 20');
});
