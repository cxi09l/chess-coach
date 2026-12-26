CREATE TABLE ideas (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  text TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('player', 'developer', 'team')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'next', 'building', 'done')),
  approved INTEGER NOT NULL DEFAULT 0,
  address_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX ideas_by_address ON ideas (address_hash, created_at);
CREATE TABLE votes (
  idea_id TEXT NOT NULL REFERENCES ideas (id) ON DELETE CASCADE,
  voter TEXT NOT NULL,
  address_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (idea_id, voter)
);
CREATE INDEX votes_by_address ON votes (idea_id, address_hash);
INSERT INTO ideas (id, title, text, role, status, approved, address_hash, created_at) VALUES
  ('0193f000-0000-7000-8000-000000000001', 'A natural coach voice', 'Replace the browser voice with one that sounds like a person.', 'team', 'open', 1, '', 1798243200000),
  ('0193f000-0000-7000-8000-000000000002', 'Coach comments that do not repeat', 'Write each comment for the position, using only facts from the engine.', 'team', 'open', 1, '', 1798243201000),
  ('0193f000-0000-7000-8000-000000000003', 'Save my games to an account', 'Open old reviews and practise on any device.', 'team', 'open', 1, '', 1798243202000),
  ('0193f000-0000-7000-8000-000000000004', 'Show my habits over many games', 'Find the mistakes I repeat, not only the ones in this game.', 'team', 'open', 1, '', 1798243203000);
INSERT INTO ideas (id, title, text, role, status, approved, address_hash, created_at) VALUES
  ('0193f000-0000-7000-8000-000000000005', 'Try my own moves during the review', 'Drag any piece and see what the move leads to.', 'team', 'done', 1, '', 1798243204000),
  ('0193f000-0000-7000-8000-000000000006', 'Find the brilliant move', 'Test every sacrifice in a position and show the ones that work.', 'team', 'done', 1, '', 1798243205000),
  ('0193f000-0000-7000-8000-000000000007', 'Show the way to checkmate', 'Play the follow-up moves to the end, even after a resignation.', 'team', 'done', 1, '', 1798243206000),
  ('0193f000-0000-7000-8000-000000000008', 'Play Stockfish', 'Choose your colour and strength, then review the game.', 'team', 'done', 1, '', 1798243207000);
