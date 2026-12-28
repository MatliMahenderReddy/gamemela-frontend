import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ludo, type LudoEvent, type LudoState, type LudoView, type Player } from '@gamemela/shared';
import { describe, expect, it, vi } from 'vitest';
import { LudoOnline } from './features/online/LudoOnline';

const players: Player[] = [
  { id: 'a', nickname: 'Asha' },
  { id: 'b', nickname: 'Ravi' },
  { id: 'c', nickname: 'Meena' },
];
const common = (meId: string, send = vi.fn().mockResolvedValue(true)) => ({
  meId,
  send,
  deadlineAt: null,
  clockOffset: 0,
});

/** A real game state from the rules engine, shaped into the view a client receives. */
function view(patch: Partial<LudoView> = {}, n = 2, you = 'a'): LudoView {
  const state: LudoState = ludo.init({
    players: players.slice(0, n),
    settings: { seconds: 30 },
    seed: 3,
    now: 0,
  });
  const base = ludo.getPublicView({ ...state, turnId: 'a' }, you);
  return { ...base, ...patch };
}

describe('LudoOnline', () => {
  it('lets the player on move roll the dice', async () => {
    const props = common('a');
    render(<LudoOnline view={view()} {...props} />);
    expect(screen.getByText('Your turn: roll the dice!')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    expect(props.send).toHaveBeenCalledWith({ type: 'roll' });
  });

  it('disables rolling and names who is playing when it is not your turn', () => {
    render(<LudoOnline view={view({}, 2, 'b')} {...common('b')} />);
    expect(screen.getByText('Asha is playing…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Waiting…' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: /Move your/ })).not.toBeInTheDocument();
  });

  it('shows only the pieces that can move as buttons and sends the piece number', async () => {
    const v = view({
      phase: 'move',
      dice: 3,
      legal: [1],
      pieces: { a: [-1, 10, 56, -1], b: [-1, -1, -1, -1] },
    });
    const props = common('a');
    render(<LudoOnline view={v} {...props} />);
    expect(screen.getByText('You rolled a 3. Choose a piece to move.')).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: /^Move your/ });
    expect(buttons).toHaveLength(1);
    await userEvent.click(buttons[0]!);
    expect(props.send).toHaveBeenCalledWith({ type: 'move', piece: 1 });
    expect(screen.getByRole('button', { name: 'Pick a piece' })).toBeDisabled();
  });

  it('offers an out-of-the-yard move after a six', () => {
    const v = view({ phase: 'move', dice: 6, legal: [0, 1, 2, 3] });
    render(<LudoOnline view={v} {...common('a')} />);
    expect(screen.getAllByRole('button', { name: /out of the yard/ })).toHaveLength(4);
  });

  it('never makes a rival piece clickable', () => {
    const v = view({ phase: 'move', dice: 6, legal: [0, 1, 2, 3] }, 2, 'b');
    render(<LudoOnline view={{ ...v, turnId: 'a' }} {...common('b')} />);
    expect(screen.queryByRole('button', { name: /Move your/ })).not.toBeInTheDocument();
  });

  it('describes the board for screen readers: every piece has a name and position', () => {
    render(<LudoOnline view={view()} {...common('a')} />);
    const board = screen.getByRole('group', { name: 'Ludo board' });
    expect(within(board).getAllByRole('img')).toHaveLength(8); // 2 players x 4 pieces
    expect(within(board).getAllByRole('img', { name: /in the yard/ })).toHaveLength(8);
    expect(
      screen.getByRole('img', { name: "Asha (you)'s Red piece 1, in the yard" }),
    ).toBeInTheDocument();
  });

  it('lists every player with their colour and how many pieces are home', () => {
    const v = view({ pieces: { a: [56, 56, -1, 4], b: [56, -1, -1, -1] } }, 2);
    render(<LudoOnline view={v} {...common('a')} />);
    const list = screen.getByRole('list', { name: 'Players' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Asha (you)');
    expect(items[0]).toHaveTextContent('Red · 2/4 home');
    expect(items[1]).toHaveTextContent('Yellow · 1/4 home');
    expect(items[0]).toHaveAttribute('aria-current', 'true');
    expect(screen.getByText(/You are/).textContent).toContain('Red');
  });

  it('describes what just happened', () => {
    const last: LudoEvent = {
      by: 'b',
      note: 'captured',
      roll: 4,
      piece: 0,
      captured: ['a'],
      auto: false,
    };
    render(<LudoOnline view={view({ last }, 2, 'a')} {...common('a')} />);
    expect(
      screen.getByText('Ravi captured a piece of Asha (you)! Roll again.'),
    ).toBeInTheDocument();
  });

  it('says so when the server played for someone', () => {
    const last: LudoEvent = {
      by: 'b',
      note: 'noMove',
      roll: 2,
      piece: null,
      captured: [],
      auto: true,
    };
    render(<LudoOnline view={view({ last })} {...common('a')} />);
    expect(screen.getByText(/time ran out, played automatically/)).toBeInTheDocument();
  });

  it('announces the winner and stops the game controls', () => {
    const v = view({
      phase: 'finished',
      winnerId: 'b',
      pieces: { a: [56, 56, 3, -1], b: [56, 56, 56, 56] },
      last: { by: 'b', note: 'home', roll: 2, piece: 3, captured: [], auto: false },
    });
    render(<LudoOnline view={v} {...common('a')} />);
    expect(screen.getByText('Ravi won the game!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Game over' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Leave game' })).not.toBeInTheDocument();
  });

  it('asks before leaving, then sends resign', async () => {
    const props = common('a');
    render(<LudoOnline view={view()} {...props} />);
    await userEvent.click(screen.getByRole('button', { name: 'Leave game' }));
    expect(props.send).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Keep playing' }));
    expect(screen.getByRole('button', { name: 'Leave game' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Leave game' }));
    await userEvent.click(screen.getByRole('button', { name: 'Yes, leave' }));
    expect(props.send).toHaveBeenCalledWith({ type: 'resign' });
  });

  it('lets a player who left keep watching without controls', () => {
    const v = view({ resigned: ['a'], turnId: 'b' }, 2);
    render(<LudoOnline view={v} {...common('a')} />);
    expect(screen.getByText('You left this game. You can keep watching.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Leave game' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Waiting…' })).toBeDisabled();
  });

  it('shows three and four player boards with a colour each', () => {
    const { unmount } = render(<LudoOnline view={view({}, 3)} {...common('a')} />);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getAllByRole('img', { name: /piece/ })).toHaveLength(12);
    unmount();
    render(<LudoOnline view={view({}, 3, 'c')} {...common('c')} />);
    expect(screen.getByText(/You are/).textContent).toMatch(/Green|Yellow|Red/);
  });
});
