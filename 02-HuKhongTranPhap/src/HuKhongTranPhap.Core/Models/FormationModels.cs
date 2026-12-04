namespace HuKhongTranPhap.Core.Models;

public enum FormationNodeType
{
    SpiritSource,
    Amplifier,
    Splitter,
    FireballEmitter,
    LifestealAnchor,
    VoidResonator
}

public sealed class FormationNode
{
    public required string Id { get; init; }
    public required FormationNodeType Type { get; init; }
    public required string Name { get; init; }
    public double X { get; set; }
    public double Y { get; set; }
    public int Level { get; set; } = 1;
    public double BasePower { get; init; } = 12;
    public int Cost { get; init; } = 25;

    public string AccentHex => Type switch
    {
        FormationNodeType.SpiritSource => "#00F5D4",
        FormationNodeType.Amplifier => "#FEE440",
        FormationNodeType.Splitter => "#00BBF9",
        FormationNodeType.FireballEmitter => "#FF4D6D",
        FormationNodeType.LifestealAnchor => "#9B5DE5",
        FormationNodeType.VoidResonator => "#F15BB5",
        _ => "#FFFFFF"
    };
}

public sealed record FormationEdge(string Id, string FromNodeId, string ToNodeId);

public sealed record PulsePacket(
    string EdgeId,
    string FromNodeId,
    string ToNodeId,
    double EnergyValue,
    int HopDepth);

public sealed record ProjectileShot(
    string SourceNodeId,
    double SourceX,
    double SourceY,
    double Damage,
    double Healing,
    string ColorHex);

public sealed class WaveEnemy
{
    public required string Name { get; set; }
    public double MaxHp { get; set; }
    public double CurrentHp { get; set; }
    public double AttackPerTick { get; set; }
}

public sealed record FormationTickResult(
    double DamageDealt,
    double HealingDone,
    bool EnemyDefeated,
    bool BarrierBroken,
    IReadOnlyList<PulsePacket> Pulses,
    IReadOnlyList<ProjectileShot> Projectiles,
    string Summary);
