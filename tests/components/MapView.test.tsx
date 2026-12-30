import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MapView from '../../components/MapView';

const renderMap = () => render(<MapView lat={52} lon={-7} />);

describe('MapView', () => {
  it('embeds OpenStreetMap centred on the coordinates with a marker', () => {
    renderMap();
    const src = screen.getByTitle('Location map').getAttribute('src') ?? '';
    expect(src).toContain('https://www.openstreetmap.org/export/embed.html?');
    expect(src).toContain('bbox=-7.1,51.9,-6.9,52.1');
    expect(src).toContain('marker=52,-7');
  });

  it('shows a scroll shield with a hint until tapped', () => {
    renderMap();
    expect(screen.getByRole('button', { name: 'Interact with map' })).toBeInTheDocument();
    expect(screen.getByText('Tap to interact')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
  });

  it('hands the map over on tap and takes it back on Done', async () => {
    const user = userEvent.setup();
    renderMap();

    await user.click(screen.getByRole('button', { name: 'Interact with map' }));
    expect(screen.queryByText('Tap to interact')).toBeNull();
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getByText('Tap to interact')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Done' })).toBeNull();
  });

  it('restores the shield when the pointer leaves the map', () => {
    const { container } = render(<MapView lat={52} lon={-7} />);
    const shield = screen.getByRole('button', { name: 'Interact with map' });
    fireEvent.click(shield);
    expect(screen.getByRole('button', { name: 'Done' })).toBeInTheDocument();
    fireEvent.mouseLeave(container.firstElementChild as Element);
    expect(screen.getByRole('button', { name: 'Interact with map' })).toBeInTheDocument();
  });
});
