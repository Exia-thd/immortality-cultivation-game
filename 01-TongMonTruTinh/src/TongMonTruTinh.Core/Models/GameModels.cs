namespace TongMonTruTinh.Core.Models;

public enum ElementType
{
    Kim,
    Moc,
    Thuy,
    Hoa,
    Tho,
    Loi
}

public enum CultivationRealm
{
    LuyenKhi = 1,
    TrucCo = 2,
    KimDan = 3,
    NguyenAnh = 4,
    HoaThan = 5
}

public enum DiscipleAssignment
{
    Idle,
    MineSpiritStones,
    GrowHerbs,
    RefinePills,
    Expedition
}

public enum CardChoiceSide
{
    Left,
    Right
}

public enum TurnPhase
{
    MonthlyAllocation,
    EventCardDecision,
    ExpeditionAutoBattle,
    GameOver,
    Victory
}

public sealed record CultivationMethod(
    string Id,
    string Name,
    ElementType Element,
    int PowerBonus,
    string Description);

public sealed class SectItem
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required string Category { get; init; } // "Pill" | "Artifact"
    public required ElementType Element { get; init; }
    public int QiBoost { get; init; }
    public int PowerBoost { get; init; }
    public int Quantity { get; set; }
}

public sealed class Disciple
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required ElementType Element { get; init; }
    public CultivationRealm Realm { get; set; } = CultivationRealm.LuyenKhi;
    public int Qi { get; set; } = 20;
    public int MaxQi => (int)Realm * 100;
    public int BasePower { get; set; } = 25;
    public int BonusPower { get; set; }
    public int MentalStability { get; set; } = 80;
    public DiscipleAssignment Assignment { get; set; } = DiscipleAssignment.MineSpiritStones;
    public CultivationMethod? EquippedMethod { get; set; }
    public bool IsMonsterTalent { get; set; }

    public int TotalPower =>
        BasePower + BonusPower + (EquippedMethod?.PowerBonus ?? 0) + ((int)Realm * 30);
}

public sealed class SectStats
{
    public int Month { get; set; } = 1;
    public int Year => ((Month - 1) / 12) + 1;
    public int MonthInYear => ((Month - 1) % 12) + 1;
    public int SpiritStones { get; set; } = 120;
    public int SpiritHerbs { get; set; } = 40;
    public int Pills { get; set; } = 5;
    public int Morale { get; set; } = 75;
    public int Prestige { get; set; } = 30;
    public int Stability { get; set; } = 80;

    public void ClampMeters()
    {
        Morale = Math.Clamp(Morale, 0, 100);
        Prestige = Math.Clamp(Prestige, 0, 100);
        Stability = Math.Clamp(Stability, 0, 100);
        SpiritStones = Math.Max(0, SpiritStones);
        SpiritHerbs = Math.Max(0, SpiritHerbs);
        Pills = Math.Max(0, Pills);
    }
}

public sealed record CardOutcome(
    string Label,
    string Summary,
    int SpiritStoneDelta = 0,
    int HerbDelta = 0,
    int PillDelta = 0,
    int MoraleDelta = 0,
    int PrestigeDelta = 0,
    int StabilityDelta = 0,
    bool TriggerExpedition = false,
    bool RecruitDisciple = false);

public sealed record EventCard(
    string Id,
    string Title,
    string Prompt,
    string Category,
    CardOutcome LeftOption,
    CardOutcome RightOption,
    bool AcceptsItemAttachment = true,
    string ItemSynergyHint = "Gắn Đan Dược hoặc Pháp Bảo để hóa giải nguy cơ hoặc tăng thưởng.");

public sealed record BattleStep(
    int StepIndex,
    int PlayerProgressPercent,
    int EnemyProgressPercent,
    string Narrative);

public sealed record ExpeditionResult(
    string SecretRealmName,
    string BossName,
    bool Victory,
    int RewardSpiritStones,
    int RewardPrestige,
    IReadOnlyList<BattleStep> Steps);
