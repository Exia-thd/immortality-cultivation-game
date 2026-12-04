using System.Text.Json;
using TongMonTruTinh.Core.Models;

namespace TongMonTruTinh.Core.Engine;

/// <summary>
/// Core state-machine engine for Tong Mon Tru Tinh (Sect Management Text-Sim).
/// </summary>
public sealed class SectGameEngine
{
    private readonly Random _rng;
    private readonly List<EventCard> _deck;
    private int _nextDiscipleId = 4;

    public SectStats Stats { get; private set; } = new();
    public TurnPhase Phase { get; private set; } = TurnPhase.MonthlyAllocation;
    public List<Disciple> Disciples { get; private set; } = [];
    public List<CultivationMethod> Methods { get; private set; } = [];
    public List<SectItem> Inventory { get; private set; } = [];
    public EventCard? CurrentCard { get; private set; }
    public ExpeditionResult? LastExpedition { get; private set; }
    public List<string> Chronicle { get; private set; } = [];

    public SectGameEngine(Random? rng = null)
    {
        _rng = rng ?? new Random();
        _deck = BuildDefaultDeck();
        InitializeNewGame();
    }

    public void InitializeNewGame()
    {
        Stats = new SectStats();
        Phase = TurnPhase.MonthlyAllocation;
        CurrentCard = null;
        LastExpedition = null;
        _nextDiscipleId = 4;

        Methods =
        [
            new("m-hoa", "Phần Thiên Quyết", ElementType.Hoa, 24, "Công pháp Hỏa hệ công sát cực mạnh."),
            new("m-thuy", "Thương Hải Tâm Kinh", ElementType.Thuy, 18, "Điều hòa linh lực, ổn định đạo tâm."),
            new("m-kim", "Thái Bạch Kiếm Điển", ElementType.Kim, 28, "Kiếm khí sắc bén chuyên phá trận."),
            new("m-moc", "Thanh Đế Trường Sinh", ElementType.Moc, 20, "Hồi phục sinh cơ, trợ giúp luyện đan."),
            new("m-loi", "Cửu Tiêu Thần Lôi", ElementType.Loi, 34, "Uy lực kinh thiên, dễ kích phát dị tượng.")
        ];

        Inventory =
        [
            new() { Id = "i-trucco-dan", Name = "Trúc Cơ Đan", Category = "Pill", Element = ElementType.Moc, QiBoost = 60, PowerBoost = 12, Quantity = 3 },
            new() { Id = "i-hoa-linh-chau", Name = "Hỏa Linh Châu", Category = "Artifact", Element = ElementType.Hoa, QiBoost = 35, PowerBoost = 25, Quantity = 2 },
            new() { Id = "i-tinh-tam-phu", Name = "Tĩnh Tâm Phù", Category = "Artifact", Element = ElementType.Thuy, QiBoost = 25, PowerBoost = 10, Quantity = 2 }
        ];

        Disciples =
        [
            new() { Id = "d-1", Name = "Lâm Thanh Phong", Element = ElementType.Kim, Realm = CultivationRealm.LuyenKhi, Qi = 50, BasePower = 35, MentalStability = 85, Assignment = DiscipleAssignment.MineSpiritStones, EquippedMethod = Methods[2] },
            new() { Id = "d-2", Name = "Tô Mộc Tuyết", Element = ElementType.Moc, Realm = CultivationRealm.LuyenKhi, Qi = 40, BasePower = 28, MentalStability = 90, Assignment = DiscipleAssignment.GrowHerbs, EquippedMethod = Methods[3] },
            new() { Id = "d-3", Name = "Hàn Viêm", Element = ElementType.Hoa, Realm = CultivationRealm.TrucCo, Qi = 70, BasePower = 55, MentalStability = 72, Assignment = DiscipleAssignment.Expedition, EquippedMethod = Methods[0] }
        ];

        Chronicle =
        [
            "Năm 1 - Tháng 1: Ngươi kế thừa chức Chưởng Môn Thanh Vân Tông đang suy tàn. Mục tiêu: trụ vững 100 năm hoặc đưa tông môn chấn hưng!"
        ];
    }

    public string BeginMonthlyTurn()
    {
        if (Phase is TurnPhase.GameOver or TurnPhase.Victory)
        {
            return "Trận đấu đã kết thúc. Hãy khởi tạo tông môn mới.";
        }

        int stoneGain = 0;
        int herbGain = 0;
        int pillGain = 0;
        int expeditionForce = 0;

        foreach (var d in Disciples)
        {
            switch (d.Assignment)
            {
                case DiscipleAssignment.MineSpiritStones:
                    stoneGain += 20 + ((int)d.Realm * 10);
                    d.Qi += 10;
                    break;
                case DiscipleAssignment.GrowHerbs:
                    herbGain += 12 + ((int)d.Realm * 5);
                    d.Qi += 12;
                    break;
                case DiscipleAssignment.RefinePills:
                    if (Stats.SpiritHerbs + herbGain >= 15)
                    {
                        herbGain -= 15;
                        pillGain += d.Element == ElementType.Moc || d.Element == ElementType.Hoa ? 2 : 1;
                    }
                    d.Qi += 15;
                    break;
                case DiscipleAssignment.Expedition:
                    expeditionForce += d.TotalPower;
                    d.Qi += 25;
                    break;
                case DiscipleAssignment.Idle:
                    d.MentalStability = Math.Clamp(d.MentalStability + 12, 0, 100);
                    d.Qi += 20;
                    break;
            }
        }

        Stats.SpiritStones += stoneGain;
        Stats.SpiritHerbs = Math.Max(0, Stats.SpiritHerbs + herbGain);
        Stats.Pills += pillGain;
        Stats.ClampMeters();

        CurrentCard = DrawContextCard();
        Phase = TurnPhase.EventCardDecision;

        string report = $"Tháng {Stats.MonthInYear}/Năm {Stats.Year}: Thu +{stoneGain} Linh Thạch, +{herbGain} Linh Thảo, +{pillGain} Đan Dược.";
        Chronicle.Insert(0, report);
        return report;
    }

    public string ResolveCurrentCard(CardChoiceSide side, string? attachedItemId = null)
    {
        if (Phase != TurnPhase.EventCardDecision || CurrentCard is null)
        {
            return "Hiện không có thẻ sự kiện nào cần xử lý.";
        }

        var outcome = side == CardChoiceSide.Left ? CurrentCard.LeftOption : CurrentCard.RightOption;

        Stats.SpiritStones += outcome.SpiritStoneDelta;
        Stats.SpiritHerbs += outcome.HerbDelta;
        Stats.Pills += outcome.PillDelta;
        Stats.Morale += outcome.MoraleDelta;
        Stats.Prestige += outcome.PrestigeDelta;
        Stats.Stability += outcome.StabilityDelta;

        string synergyBonusMsg = string.Empty;
        if (!string.IsNullOrWhiteSpace(attachedItemId) && CurrentCard.AcceptsItemAttachment)
        {
            var item = Inventory.FirstOrDefault(i => i.Id == attachedItemId && i.Quantity > 0);
            if (item is not null)
            {
                item.Quantity--;
                Stats.Stability += 10;
                Stats.Prestige += 6;
                synergyBonusMsg = $" (Gắn thẻ [{item.Name}] hóa giải hao tổn: +10 Trận Pháp, +6 Danh Vọng)";
            }
        }

        if (outcome.RecruitDisciple)
        {
            RecruitRandomDisciple();
        }

        Stats.ClampMeters();
        string summary = $"[{CurrentCard.Title}] -> {outcome.Label}: {outcome.Summary}{synergyBonusMsg}";
        Chronicle.Insert(0, summary);

        bool shouldBattle = outcome.TriggerExpedition || Disciples.Any(d => d.Assignment == DiscipleAssignment.Expedition);
        CurrentCard = null;

        if (CheckEndConditions())
        {
            return summary;
        }

        if (shouldBattle)
        {
            Phase = TurnPhase.ExpeditionAutoBattle;
            LastExpedition = RunExpeditionBattle();
            Chronicle.Insert(0, $"Bí cảnh [{LastExpedition.SecretRealmName}]: {(LastExpedition.Victory ? "Đại thắng" : "Thất bại")}, +{LastExpedition.RewardSpiritStones} Linh Thạch.");
        }

        AdvanceMonth();
        return summary;
    }

    public SynergyEvaluation ApplyTrainingCombo(string discipleId, string? methodId, string? itemId)
    {
        var disciple = Disciples.FirstOrDefault(d => d.Id == discipleId)
            ?? throw new InvalidOperationException($"Disciple '{discipleId}' not found.");

        if (!string.IsNullOrWhiteSpace(methodId))
        {
            disciple.EquippedMethod = Methods.FirstOrDefault(m => m.Id == methodId);
        }

        SectItem? item = null;
        if (!string.IsNullOrWhiteSpace(itemId))
        {
            item = Inventory.FirstOrDefault(i => i.Id == itemId && i.Quantity > 0);
            if (item is not null)
            {
                item.Quantity--;
            }
        }

        var eval = SynergyCalculator.EvaluateCultivationCombo(disciple, disciple.EquippedMethod, item);
        disciple.Qi += eval.EffectiveQiGain;
        disciple.BonusPower += eval.EffectivePowerGain;
        if (eval.UnlockedMonsterTalent)
        {
            disciple.IsMonsterTalent = true;
        }

        Chronicle.Insert(0, $"Phối hợp công pháp cho {disciple.Name}: {eval.SynergyLabel} (+{eval.EffectiveQiGain} Linh Lực, +{eval.EffectivePowerGain} Chiến Lực).");
        return eval;
    }

    public BreakthroughResult TryBreakthrough(string discipleId)
    {
        var disciple = Disciples.FirstOrDefault(d => d.Id == discipleId)
            ?? throw new InvalidOperationException($"Disciple '{discipleId}' not found.");

        var result = SynergyCalculator.AttemptBreakthrough(disciple, _rng);
        if (result.Succeeded)
        {
            Stats.Prestige += 8;
            Stats.ClampMeters();
        }
        Chronicle.Insert(0, result.Message);
        return result;
    }

    public ExpeditionResult RunExpeditionBattle()
    {
        var vanguard = Disciples
            .Where(d => d.Assignment == DiscipleAssignment.Expedition)
            .OrderByDescending(d => d.TotalPower)
            .ToList();

        if (vanguard.Count == 0 && Disciples.Count > 0)
        {
            vanguard.Add(Disciples.OrderByDescending(d => d.TotalPower).First());
        }

        int teamPower = vanguard.Sum(d => d.TotalPower);
        int difficulty = 90 + (Stats.Year * 12) + _rng.Next(0, 40);
        string realmName = difficulty > 160 ? "Thái Cổ Ma Uyên" : "Huyền Thiên Bí Cảnh";
        string bossName = difficulty > 160 ? "Huyết Sát Yêu Tôn" : "Thiết Giáp Thạch Khôi";

        var steps = new List<BattleStep>();
        int playerProgress = 0;
        int enemyProgress = 0;

        for (int i = 1; i <= 5; i++)
        {
            int pStep = Math.Clamp((teamPower * 22) / Math.Max(1, difficulty) + _rng.Next(6, 18), 8, 30);
            int eStep = _rng.Next(12, 23);
            playerProgress = Math.Min(100, playerProgress + pStep);
            enemyProgress = Math.Min(100, enemyProgress + eStep);

            steps.Add(new BattleStep(
                i,
                playerProgress,
                enemyProgress,
                $"Hiệp {i}: Đệ tử tung kiếm quyết ({playerProgress}%), {bossName} phản công ({enemyProgress}%)."));

            if (playerProgress >= 100 || enemyProgress >= 100)
            {
                break;
            }
        }

        bool victory = playerProgress >= enemyProgress;
        int rewardStones = victory ? 55 + _rng.Next(15, 45) : 10;
        int rewardPrestige = victory ? 8 : -4;

        Stats.SpiritStones += rewardStones;
        Stats.Prestige += rewardPrestige;
        Stats.ClampMeters();

        return new ExpeditionResult(realmName, bossName, victory, rewardStones, rewardPrestige, steps);
    }

    public string ExportSaveJson() =>
        JsonSerializer.Serialize(new { Stats, Disciples, Inventory, Chronicle }, new JsonSerializerOptions { WriteIndented = true });

    private void AdvanceMonth()
    {
        Stats.Month++;
        if (Stats.Year > 100 || Stats.Prestige >= 100)
        {
            Phase = TurnPhase.Victory;
            Chronicle.Insert(0, "CHÚC MỪNG! Thanh Vân Tông chấn hưng thiên hạ, danh chấn Tu Chân Giới!");
            return;
        }

        if (!CheckEndConditions())
        {
            Phase = TurnPhase.MonthlyAllocation;
        }
    }

    private bool CheckEndConditions()
    {
        if (Stats.Morale <= 0 || Stats.Stability <= 0)
        {
            Phase = TurnPhase.GameOver;
            Chronicle.Insert(0, "TÔNG MÔN DIỆT VONG: Nhân tâm ly tán hoặc hộ tông đại trận vỡ nát.");
            return true;
        }
        return false;
    }

    private void RecruitRandomDisciple()
    {
        string[] names = ["Diệp Phàm", "Mục Trần", "Lãnh Băng Ngưng", "Bạch Tiểu Thuần", "Sở Phong"];
        var element = (ElementType)_rng.Next(0, Enum.GetValues<ElementType>().Length);
        var name = names[_rng.Next(names.Length)];
        Disciples.Add(new Disciple
        {
            Id = $"d-{_nextDiscipleId++}",
            Name = name,
            Element = element,
            Realm = CultivationRealm.LuyenKhi,
            Qi = 30,
            BasePower = 30 + _rng.Next(5, 20),
            MentalStability = 80
        });
    }

    private EventCard DrawContextCard()
    {
        if (Stats.Stability < 55)
        {
            return _deck[0]; // Ma dao tap kich
        }
        if (Disciples.Any(d => d.MentalStability < 55))
        {
            return _deck[1]; // Tau hoa nhap ma
        }
        return _deck[_rng.Next(_deck.Count)];
    }

    private static List<EventCard> BuildDefaultDeck() =>
    [
        new(
            "card-demon-raid",
            "Ma Đạo Tập Kích",
            "Huyết Ma Tông dẫn đệ tử vây đánh sơn môn đòi cống nạp 40 Linh Thạch.",
            "Crisis",
            new("Nghênh chiến phá trận", "Đệ tử xuất trận đẩy lùi ma tu, hao tổn đại trận nhưng tăng danh vọng.", SpiritStoneDelta: -15, MoraleDelta: 8, PrestigeDelta: 10, StabilityDelta: -14, TriggerExpedition: true),
            new("Nộp Linh Thạch giảng hòa", "Tạm giữ bình yên cho tông môn nhưng sĩ khí giảm sút.", SpiritStoneDelta: -40, MoraleDelta: -12, PrestigeDelta: -8, StabilityDelta: 5)),
        new(
            "card-qi-deviation",
            "Đệ Tử Tẩu Hỏa Nhập Ma",
            "Một đệ tử tham công liều lĩnh, linh khí nghịch chuyển bên trong kinh mạch!",
            "Crisis",
            new("Dùng Đan Dược cứu chữa", "Tiêu hao 2 Đan Dược ổn định kinh mạch và tăng lòng trung thành.", PillDelta: -2, MoraleDelta: 10, StabilityDelta: 4),
            new("Phong ấn cấm địa", "Đệ tử bị thương nặng nhưng bảo toàn tài nguyên tông môn.", MoraleDelta: -10, PrestigeDelta: -4, StabilityDelta: -5)),
        new(
            "card-talent",
            "Thiên Kiêu Bái Sư",
            "Một thiếu niên mang linh căn dị biến quỳ trước sơn môn cầu bái nhập tông.",
            "Opportunity",
            new("Thu nhận làm nội môn", "Chiêu mộ đệ tử mới và ban 25 Linh Thạch tẩy tủy.", SpiritStoneDelta: -25, MoraleDelta: 8, PrestigeDelta: 6, RecruitDisciple: true),
            new("Tặng lộ phí từ chối", "Giữ ổn định tài nguyên nhưng bỏ lỡ nhân tài.", SpiritStoneDelta: -5, PrestigeDelta: -2)),
        new(
            "card-secret-realm",
            "Bí Cảnh Thượng Cổ Mở Cửa",
            "Thiên địa dị biến, lối vào bí cảnh xuất hiện gần Thanh Vân Sơn.",
            "Opportunity",
            new("Phái đệ tử thám hiểm", "Kích hoạt auto-battle càn quét bí cảnh để đoạt bảo vật!", SpiritStoneDelta: -10, PrestigeDelta: 5, TriggerExpedition: true),
            new("Thu thập linh thảo ngoại vi", "An toàn thu hoạch tài nguyên không mạo hiểm.", HerbDelta: 22, StabilityDelta: 5))
    ];
}
