using TongMonTruTinh.Core.Engine;
using TongMonTruTinh.Core.Models;

namespace TongMonTruTinh.Tests;

public sealed class SectEngineTests
{
    [Fact]
    public void MonthlyTurn_AdvancesToEventCardAndCollectsResources()
    {
        var engine = new SectGameEngine(new Random(42));
        int initialStones = engine.Stats.SpiritStones;

        engine.BeginMonthlyTurn();

        Assert.Equal(TurnPhase.EventCardDecision, engine.Phase);
        Assert.NotNull(engine.CurrentCard);
        Assert.True(engine.Stats.SpiritStones > initialStones);
    }

    [Fact]
    public void SynergyCombo_ExactElementAndMatchingItem_UnlocksMonsterTalent()
    {
        var disciple = new Disciple
        {
            Id = "d-test",
            Name = "Test",
            Element = ElementType.Hoa,
            Qi = 10
        };
        var method = new CultivationMethod("m1", "Hỏa Quyết", ElementType.Hoa, 25, "Fire");
        var item = new SectItem { Id = "i1", Name = "Hỏa Châu", Category = "Artifact", Element = ElementType.Hoa, QiBoost = 40, PowerBoost = 20, Quantity = 1 };

        var eval = SynergyCalculator.EvaluateCultivationCombo(disciple, method, item);

        Assert.True(eval.UnlockedMonsterTalent);
        Assert.True(eval.Multiplier >= 1.8);
        Assert.True(eval.EffectiveQiGain > 100);
    }

    [Fact]
    public void ResolveCard_WithAttachedItem_AdvancesMonthAndLogsExpedition()
    {
        var engine = new SectGameEngine(new Random(7));
        engine.BeginMonthlyTurn();
        string itemId = engine.Inventory[0].Id;
        int initialQty = engine.Inventory[0].Quantity;

        engine.ResolveCurrentCard(CardChoiceSide.Left, itemId);

        Assert.Equal(2, engine.Stats.Month);
        Assert.Equal(initialQty - 1, engine.Inventory[0].Quantity);
        Assert.Equal(TurnPhase.MonthlyAllocation, engine.Phase);
    }

    [Fact]
    public void AttemptBreakthrough_WithFullQiAndHighStability_IncreasesRealm()
    {
        var disciple = new Disciple
        {
            Id = "d-bt",
            Name = "Breakthrough",
            Element = ElementType.Kim,
            Realm = CultivationRealm.LuyenKhi,
            Qi = 100,
            MentalStability = 95,
            IsMonsterTalent = true
        };

        var result = SynergyCalculator.AttemptBreakthrough(disciple, new Random(1));

        Assert.True(result.Succeeded);
        Assert.Equal(CultivationRealm.TrucCo, disciple.Realm);
    }
}
