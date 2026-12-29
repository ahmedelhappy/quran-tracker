import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ordOfKey } from '../utils/verseIndex';
import { progressAPI } from './api';
import { readMemorized, saveMemorizedChange } from './memorized';

vi.mock('./api', () => ({
  progressAPI: { getJuzProgress: vi.fn(), getAllProgress: vi.fn(), changeMemorized: vi.fn(), updateUnits: vi.fn() },
}));

const verses = (from, to) => ({ from: ordOfKey(from), to: ordOfKey(to) });
// Page 1 is 1:1-7; page 2 is 2:1-5; page 3 opens on 2:6.
const change = { added: [verses('1:1', '2:7')], removed: [verses('2:20', '2:21')] };

describe('saveMemorizedChange', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    progressAPI.changeMemorized.mockResolvedValue({});
    progressAPI.updateUnits.mockResolvedValue({});
  });

  it('sends whole pages in one request, then the parts of pages, removals first', async () => {
    await saveMemorizedChange(change);
    expect(progressAPI.changeMemorized.mock.calls).toEqual([[{ add: [1, 2], remove: [] }]]);
    expect(progressAPI.updateUnits.mock.calls).toEqual([
      [{ action: 'remove', unit: 'verses', ref: { from: '2:20', to: '2:21' } }],
      [{ action: 'add', unit: 'verses', ref: { from: '2:6', to: '2:7' } }],
    ]);
  });

  it('sends nothing about pages when only a part of one changed', async () => {
    await saveMemorizedChange({ added: [verses('2:6', '2:7')], removed: [] });
    expect(progressAPI.changeMemorized).not.toHaveBeenCalled();
    expect(progressAPI.updateUnits).toHaveBeenCalledTimes(1);
  });

  it('says whether a save that failed had gone through in part', async () => {
    progressAPI.changeMemorized.mockRejectedValueOnce(new Error('down'));
    await expect(saveMemorizedChange(change)).rejects.toMatchObject({ isPartlySaved: false });
    progressAPI.updateUnits.mockRejectedValueOnce(new Error('down'));
    await expect(saveMemorizedChange(change)).rejects.toMatchObject({ isPartlySaved: true });
  });
});

describe('readMemorized', () => {
  it('counts a page known in part as just that part', async () => {
    progressAPI.getJuzProgress.mockResolvedValue({ data: { data: ['juz'] } });
    progressAPI.getAllProgress.mockResolvedValue({
      data: { data: { memorizedPages: [1, 3], partialPages: [{ pageNumber: 3, segments: [{ from: '2:6', to: '2:7' }] }] } },
    });
    const memorized = await readMemorized();
    expect(memorized).toMatchObject({ juz: ['juz'], pages: [1, 3] });
    expect(memorized.coverage).toEqual([verses('1:1', '1:7'), verses('2:6', '2:7')]);
  });
});
