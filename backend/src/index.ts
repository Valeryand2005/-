import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { eventsRouter } from './routes/events.js';
import { deadlinesRouter } from './routes/deadlines.js';
import { studentsRouter } from './routes/students.js';
import { financesRouter } from './routes/finances.js';
import { sportsRouter } from './routes/sports.js';

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors({ origin: true }));
app.use(express.json());

app.use('/api/events', eventsRouter);
app.use('/api/deadlines', deadlinesRouter);
app.use('/api/students', studentsRouter);
app.use('/api/finances', financesRouter);
app.use('/api/sports', sportsRouter);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});




