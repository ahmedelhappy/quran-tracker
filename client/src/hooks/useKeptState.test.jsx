import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';
import { useKeptState } from './useKeptState';

const List = () => {
  const [all, setAll] = useKeptState('all', false);
  return <><button onClick={() => setAll(true)}>{all ? 'everything' : 'some'}</button><Link to="/page">open</Link></>;
};
const Page = () => {
  const navigate = useNavigate();
  return <><button onClick={() => navigate(-1)}>back</button><Link to="/">home</Link></>;
};

describe('useKeptState', () => {
  afterEach(cleanup);

  it('is there after going Back, and starts clean when the page is opened again', () => {
    render(<MemoryRouter><Routes><Route path="/" element={<List />} /><Route path="/page" element={<Page />} /></Routes></MemoryRouter>);
    fireEvent.click(screen.getByText('some'));
    expect(screen.getByText('everything')).toBeTruthy();
    fireEvent.click(screen.getByText('open'));
    fireEvent.click(screen.getByText('back'));
    expect(screen.getByText('everything')).toBeTruthy();
    fireEvent.click(screen.getByText('open'));
    fireEvent.click(screen.getByText('home'));
    expect(screen.getByText('some')).toBeTruthy();
  });
});
