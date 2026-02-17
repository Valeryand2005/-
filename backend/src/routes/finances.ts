import { Router } from 'express';
import { prisma } from '../lib/prisma.js';

export const financesRouter = Router();

function mapSalary(s: { id: string; date: Date; amount: number; source: string }) {
  return { id: s.id, date: s.date.toISOString(), amount: s.amount, source: s.source };
}

function mapExpense(e: { id: string; date: Date; amount: number; description: string }) {
  return { id: e.id, date: e.date.toISOString(), amount: e.amount, description: e.description };
}

// Salary entries
financesRouter.get('/salary', async (_req, res) => {
  try {
    const entries = await prisma.salaryEntry.findMany({ orderBy: { date: 'desc' } });
    res.json(entries.map(mapSalary));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch salary entries' });
  }
});

financesRouter.post('/salary', async (req, res) => {
  try {
    const body = req.body as { date: string; amount: number; source: string };
    const s = await prisma.salaryEntry.create({
      data: { date: new Date(body.date), amount: body.amount, source: body.source },
    });
    res.status(201).json(mapSalary(s));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create salary entry' });
  }
});

financesRouter.patch('/salary/:id', async (req, res) => {
  try {
    const body = req.body as { date?: string; amount?: number; source?: string };
    const data: { date?: Date; amount?: number; source?: string } = {};
    if (body.date != null) data.date = new Date(body.date);
    if (body.amount != null) data.amount = body.amount;
    if (body.source != null) data.source = body.source;
    const s = await prisma.salaryEntry.update({
      where: { id: req.params.id },
      data,
    });
    res.json(mapSalary(s));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update salary entry' });
  }
});

financesRouter.delete('/salary/:id', async (req, res) => {
  try {
    await prisma.salaryEntry.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete salary entry' });
  }
});

// Expenses
financesRouter.get('/expenses', async (_req, res) => {
  try {
    const expenses = await prisma.expense.findMany({ orderBy: { date: 'desc' } });
    res.json(expenses.map(mapExpense));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to fetch expenses' });
  }
});

financesRouter.post('/expenses', async (req, res) => {
  try {
    const body = req.body as { date: string; amount: number; description: string };
    const e = await prisma.expense.create({
      data: { date: new Date(body.date), amount: body.amount, description: body.description },
    });
    res.status(201).json(mapExpense(e));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to create expense' });
  }
});

financesRouter.patch('/expenses/:id', async (req, res) => {
  try {
    const body = req.body as { date?: string; amount?: number; description?: string };
    const data: { date?: Date; amount?: number; description?: string } = {};
    if (body.date != null) data.date = new Date(body.date);
    if (body.amount != null) data.amount = body.amount;
    if (body.description != null) data.description = body.description;
    const e = await prisma.expense.update({
      where: { id: req.params.id },
      data,
    });
    res.json(mapExpense(e));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update expense' });
  }
});

financesRouter.delete('/expenses/:id', async (req, res) => {
  try {
    await prisma.expense.delete({ where: { id: req.params.id } });
    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to delete expense' });
  }
});




