// @vitest-environment jsdom

import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { calculateCart } from '../engine/autosize';
import { CART_PRESETS, DEFAULT_INPUT } from '../engine/presets';
import type { CartInput } from '../engine/types';
import { Sidebar } from './Sidebar';

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

function renderSidebar(initial: CartInput = DEFAULT_INPUT) {
  const onChange = vi.fn<(next: CartInput) => void>();
  function TestSidebar() {
    const [input, setInput] = useState(initial);
    return <Sidebar input={input} calc={calculateCart(input)} onChange={(next) => {
      onChange(next);
      setInput(next);
    }} />;
  }
  act(() => root.render(<TestSidebar />));
  return onChange;
}

function typeValue(field: HTMLInputElement, value: string) {
  act(() => {
    // Use the native setter so React detects the browser-like input change.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(field, value);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

it('accepts an empty field and short prefixes until Enter commits the full width', () => {
  const onChange = renderSidebar();
  const width = container.querySelector<HTMLInputElement>('input[type="number"]')!;
  act(() => width.focus());
  for (const value of ['', '3', '32', '320', '3200']) {
    typeValue(width, value);
    expect(width.value).toBe(value);
    expect(onChange).not.toHaveBeenCalled();
  }

  act(() => width.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })));
  expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ screenWidthMm: 3200 }));
  expect(width.value).toBe('3200');
});

it('restores an abandoned empty field and applies the minimum only on commit', () => {
  const onChange = renderSidebar();
  const width = container.querySelector<HTMLInputElement>('input[type="number"]')!;
  act(() => width.focus());
  typeValue(width, '');
  act(() => width.blur());
  expect(width.value).toBe(String(DEFAULT_INPUT.screenWidthMm));
  expect(onChange).not.toHaveBeenCalled();

  act(() => width.focus());
  typeValue(width, '4');
  expect(width.value).toBe('4');
  act(() => width.blur());
  expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ screenWidthMm: 400 }));
  expect(width.value).toBe('400');
});

it('uses an empty manual ballast as automatic only after leaving the field', () => {
  const onChange = renderSidebar({ ...CART_PRESETS[2].input, manualCwMassKg: 120 });
  const ballast = container.querySelector<HTMLInputElement>('input[placeholder]')!;
  act(() => ballast.focus());
  typeValue(ballast, '');
  expect(ballast.value).toBe('');
  expect(onChange).not.toHaveBeenCalled();

  act(() => ballast.blur());
  expect(onChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ manualCwMassKg: null }));
  expect(ballast.value).toBe('');
});
