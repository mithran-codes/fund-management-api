-- CreateIndex: funds list ordering
CREATE INDEX "funds_created_at_idx" ON "funds"("created_at");

-- CreateIndex: investors list ordering
CREATE INDEX "investors_created_at_idx" ON "investors"("created_at");

-- CreateIndex: investments by fund with date ordering (covers WHERE fund_id = ? ORDER BY investment_date)
CREATE INDEX "investments_fund_id_investment_date_idx" ON "investments"("fund_id", "investment_date");

-- CreateIndex: investments by investor (FK lookups)
CREATE INDEX "investments_investor_id_idx" ON "investments"("investor_id");
