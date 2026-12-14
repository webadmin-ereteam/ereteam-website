-- The runtime can provision this table on the first connection after an outage.
CREATE TABLE IF NOT EXISTS "SiteTransferDaily" (
  day date NOT NULL, area varchar(16) NOT NULL, queries bigint NOT NULL,
  bytes bigint NOT NULL, PRIMARY KEY(day, area)
);
