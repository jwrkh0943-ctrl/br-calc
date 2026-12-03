/* br-calc engine — Reforma Tributária 2026 → 2027
   All values in BRL. Pure functions, no DOM. */
(function (g) {
  'use strict';

  var RATES = {
    cbsRef: 0.113,      // TCU Acórdão 2.933/2026: 11,3468% rounded to 11,3%
    cbs2027: 0.112,     // art. 347 LC 214/2025: −0,1 p.p. in 2027 and 2028
    ibs2027: 0.001,     // art. 344: 0,05% state + 0,05% municipal
    pisCum: 0.0365,     // PIS 0,65% + Cofins 3,00%
    pisNao: 0.0925      // PIS 1,65% + Cofins 7,60%
  };

  var SECTORS = [
    { id: 'padrao', reduction: 0,    label: 'Padrão (comércio, indústria, serviços em geral)' },
    { id: 'prof',   reduction: 0.30, label: 'Profissão regulamentada (advogado, contador, engenheiro…)' },
    { id: 'saude',  reduction: 0.60, label: 'Saúde, educação, medicamentos, alimentos, cultura' },
    { id: 'zero',   reduction: 1.00, label: 'Cesta Básica Nacional / alíquota zero' }
  ];

  function round2(v) { return Math.round((v + Number.EPSILON) * 100) / 100; }

  function calc(o) {
    o = o || {};
    var revenue = Math.max(0, +o.revenue || 0);
    var purchases = Math.max(0, +o.purchases || 0);
    if (purchases > revenue && o.allowOver !== true) { purchases = revenue; }
    var reduction = Math.min(1, Math.max(0, +o.reduction || 0));
    var regime = o.regime === 'cum' ? 'cum' : 'nao';
    var cbsRate = (o.cbsRate != null && o.cbsRate !== '' ? +o.cbsRate : 11.2) / 100;
    var ibsRate = (o.ibsRate != null && o.ibsRate !== '' ? +o.ibsRate : 0.1) / 100;
    var creditShare = Math.min(1, Math.max(0, (o.creditShare != null && o.creditShare !== '' ? +o.creditShare : 100) / 100));

    var oldRate = regime === 'cum' ? RATES.pisCum : RATES.pisNao;
    var oldDebit = revenue * oldRate;
    var oldCredit = regime === 'cum' ? 0 : purchases * oldRate;
    var oldNet = Math.max(0, oldDebit - oldCredit);

    var newCbsRate = cbsRate * (1 - reduction);
    var newIbsRate = ibsRate * (1 - reduction);
    var newRate = newCbsRate + newIbsRate;

    var cbsDebit = revenue * newCbsRate;
    // credit follows the tax charged by the supplier (standard rate), not the buyer's reduced rate
    var cbsCredit = purchases * cbsRate * creditShare;
    var cbsNet = Math.max(0, cbsDebit - cbsCredit);

    var ibsDebit = revenue * newIbsRate;
    var ibsCredit = purchases * ibsRate * creditShare;
    var ibsNet = Math.max(0, ibsDebit - ibsCredit);

    var newNet = cbsNet + ibsNet;
    var carry = Math.max(0, (cbsCredit + ibsCredit) - (cbsDebit + ibsDebit));
    var delta = newNet - oldNet;
    var deltaPct = oldNet > 0 ? delta / oldNet : null;
    var oldEff = revenue > 0 ? oldNet / revenue : 0;
    var newEff = revenue > 0 ? newNet / revenue : 0;

    // share of revenue in credit-eligible purchases that would make 2027 equal 2026
    var breakEvenShare = null;
    var stdRate = cbsRate + ibsRate;
    if (revenue > 0 && stdRate > 0) {
      breakEvenShare = (newRate - oldNet / revenue) / stdRate;
      if (breakEvenShare < 0) { breakEvenShare = 0; }
      if (breakEvenShare > 1) { breakEvenShare = 1; }
    }

    return {
      revenue: revenue, purchases: purchases, reduction: reduction, regime: regime, creditShare: creditShare, carry: carry, stdRate: stdRate,
      oldRate: oldRate, cbsRate: cbsRate, ibsRate: ibsRate,
      newCbsRate: newCbsRate, newIbsRate: newIbsRate, newRate: newRate,
      oldDebit: oldDebit, oldCredit: oldCredit, oldNet: oldNet,
      cbsDebit: cbsDebit, cbsCredit: cbsCredit, cbsNet: cbsNet,
      ibsDebit: ibsDebit, ibsCredit: ibsCredit, ibsNet: ibsNet,
      newNet: newNet, delta: delta, deltaPct: deltaPct,
      oldEff: oldEff, newEff: newEff,
      deltaEff: newEff - oldEff,
      priceAdjust: revenue > 0 ? delta / revenue : 0,
      breakEvenShare: breakEvenShare,
      monthlyDelta: delta / 12
    };
  }

  // Tax at a given revenue, keeping the same purchases/revenue ratio
  function atRevenue(base, revenue) {
    var share = base.revenue > 0 ? base.purchases / base.revenue : 0;
    return calc({
      revenue: revenue, purchases: revenue * share, reduction: base.reduction,
      regime: base.regime, cbsRate: base.cbsRate * 100, ibsRate: base.ibsRate * 100,
      creditShare: base.creditShare * 100
    });
  }

  var api = { RATES: RATES, SECTORS: SECTORS, calc: calc, atRevenue: atRevenue, round2: round2 };
  if (typeof module !== 'undefined' && module.exports) { module.exports = api; }
  g.BRCalc = api;
})(typeof window !== 'undefined' ? window : globalThis);
