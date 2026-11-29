import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import Filters from './Filters';

const renderFilters = (selected: { species?: string[]; strains?: string[]; provenances?: string[] } = {}, viewPath: string | null = null) => {
  const handlers = {
    onSpeciesChange: vi.fn(),
    onStrainChange: vi.fn(),
    onProvenanceChange: vi.fn(),
    onClearFilters: vi.fn(),
  };
  render(
    <Filters
      uniqueSpecies={['Duck', 'Goose']}
      uniqueStrains={['H5N1', 'H7N2']}
      uniqueProvenances={['Wild', 'Livestock']}
      selectedSpecies={selected.species ?? []}
      selectedStrains={selected.strains ?? []}
      selectedProvenances={selected.provenances ?? []}
      viewPath={viewPath}
      {...handlers}
    />
  );
  return handlers;
};

test('toggles report their pressed state to assistive tech', () => {
  renderFilters({ species: ['Duck'], strains: ['H7N2'] });
  expect(screen.getByRole('button', { name: 'Duck' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Goose' })).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByRole('button', { name: 'H7N2' })).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: 'Wild' })).toHaveAttribute('aria-pressed', 'false');
});

test('clicking a toggle reports which value changed', () => {
  const { onSpeciesChange, onStrainChange, onProvenanceChange } = renderFilters();
  fireEvent.click(screen.getByRole('button', { name: 'Goose' }));
  fireEvent.click(screen.getByRole('button', { name: 'H5N1' }));
  fireEvent.click(screen.getByRole('button', { name: 'Livestock' }));
  expect(onSpeciesChange).toHaveBeenCalledWith('Goose');
  expect(onStrainChange).toHaveBeenCalledWith('H5N1');
  expect(onProvenanceChange).toHaveBeenCalledWith('Livestock');
});

test('Clear filters is unavailable until something is selected, but stays focusable', () => {
  const { onClearFilters } = renderFilters();
  const clear = screen.getByRole('button', { name: 'Clear filters' });
  expect(clear).toHaveAttribute('aria-disabled', 'true');
  expect(clear).not.toBeDisabled();
  fireEvent.click(clear);
  expect(onClearFilters).not.toHaveBeenCalled();
});

test('Clear filters calls the clear handler', () => {
  const { onClearFilters } = renderFilters({ provenances: ['Wild'] });
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(onClearFilters).toHaveBeenCalledTimes(1);
});

test('copies an absolute link for the current view and announces success', async () => {
  const path = '/geodata-dashboard-ui/?strains=H5N1&from=6500#map';
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal('navigator', { clipboard: { writeText } });

  try {
    renderFilters({ strains: ['H5N1'] }, path);
    fireEvent.click(screen.getByRole('button', { name: 'Copy view link' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Link copied'));
    expect(writeText).toHaveBeenCalledWith(window.location.origin + path);
  } finally {
    vi.unstubAllGlobals();
  }
});

test('points to the address bar when clipboard permission is denied', async () => {
  const writeText = vi.fn().mockRejectedValue(new Error('Permission denied'));
  vi.stubGlobal('navigator', { clipboard: { writeText } });

  try {
    renderFilters({}, '/geodata-dashboard-ui/');
    fireEvent.click(screen.getByRole('button', { name: 'Copy view link' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Copy the link from the address bar.'));
  } finally {
    vi.unstubAllGlobals();
  }
});
