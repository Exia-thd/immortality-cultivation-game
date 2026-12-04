using HuKhongTranPhap.Core.Engine;
using HuKhongTranPhap.Core.Models;

namespace HuKhongTranPhap.Tests;

public sealed class FormationEngineTests
{
    [Fact]
    public void StarterCircuit_PropagatesPulsesAndDealsDamage()
    {
        var engine = new FormationGraphEngine();
        engine.StartWave();

        var tick = engine.StepSimulationTick();

        Assert.True(tick.DamageDealt > 0);
        Assert.True(tick.HealingDone > 0);
        Assert.NotEmpty(tick.Pulses);
        Assert.NotEmpty(tick.Projectiles);
    }

    [Fact]
    public void TryConnect_RejectsCycleCreation()
    {
        var engine = new FormationGraphEngine();
        var src = engine.Nodes.First(n => n.Type == FormationNodeType.SpiritSource);
        var fire = engine.Nodes.First(n => n.Type == FormationNodeType.FireballEmitter);

        var (success, _) = engine.TryConnect(fire.Id, src.Id);

        Assert.False(success);
    }

    [Fact]
    public void BuyAndUpgradeNode_IncreasesDamageOutput()
    {
        var engine = new FormationGraphEngine();
        double baseline = engine.StepSimulationTick().DamageDealt;

        var amp = engine.Nodes.First(n => n.Type == FormationNodeType.Amplifier);
        var (upgraded, _) = engine.UpgradeNode(amp.Id);
        double upgradedDmg = engine.StepSimulationTick().DamageDealt;

        Assert.True(upgraded);
        Assert.True(upgradedDmg > baseline);
    }
}
