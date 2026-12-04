using TongMonTruTinh.Core.Models;

namespace TongMonTruTinh.Core.Engine;

public sealed record SynergyEvaluation(
    double Multiplier,
    string SynergyLabel,
    int EffectiveQiGain,
    int EffectivePowerGain,
    bool UnlockedMonsterTalent);

public sealed record BreakthroughResult(
    bool Succeeded,
    bool QiDeviation,
    CultivationRealm NewRealm,
    string Message);

/// <summary>
/// Evaluates Five-Elements cultivation synergy and realm breakthroughs.
/// </summary>
public static class SynergyCalculator
{
    public static bool Generates(ElementType source, ElementType target) =>
        (source, target) switch
        {
            (ElementType.Moc, ElementType.Hoa) => true,
            (ElementType.Hoa, ElementType.Tho) => true,
            (ElementType.Tho, ElementType.Kim) => true,
            (ElementType.Kim, ElementType.Thuy) => true,
            (ElementType.Thuy, ElementType.Moc) => true,
            (ElementType.Loi, ElementType.Hoa) => true,
            _ => false
        };

    public static SynergyEvaluation EvaluateCultivationCombo(
        Disciple disciple,
        CultivationMethod? method,
        SectItem? item)
    {
        ArgumentNullException.ThrowIfNull(disciple);

        double multiplier = 1.0;
        var tags = new List<string>();

        if (method is not null)
        {
            if (method.Element == disciple.Element)
            {
                multiplier += 0.50;
                tags.Add("Công pháp đồng căn (+50%)");
            }
            else if (Generates(method.Element, disciple.Element) || Generates(disciple.Element, method.Element))
            {
                multiplier += 0.30;
                tags.Add("Ngũ hành tương sinh (+30%)");
            }
        }

        if (item is not null)
        {
            if (item.Element == disciple.Element)
            {
                multiplier += 0.40;
                tags.Add("Vật phẩm cộng hưởng (+40%)");
            }
            else if (method is not null && Generates(item.Element, method.Element))
            {
                multiplier += 0.35;
                tags.Add("Đan-Công tương trợ (+35%)");
            }
        }

        bool monsterTalent = multiplier >= 1.80;
        if (monsterTalent)
        {
            tags.Add("ĐỆ TỬ QUÁI VẬT!");
        }

        int baseQi = 35 + (item?.QiBoost ?? 0);
        int basePower = (item?.PowerBoost ?? 0) + (method is not null ? 8 : 0);

        return new SynergyEvaluation(
            Multiplier: Math.Round(multiplier, 2),
            SynergyLabel: tags.Count > 0 ? string.Join(" • ", tags) : "Cơ bản (x1.0)",
            EffectiveQiGain: (int)Math.Round(baseQi * multiplier),
            EffectivePowerGain: (int)Math.Round(basePower * multiplier),
            UnlockedMonsterTalent: monsterTalent);
    }

    public static BreakthroughResult AttemptBreakthrough(Disciple disciple, Random rng)
    {
        ArgumentNullException.ThrowIfNull(disciple);
        ArgumentNullException.ThrowIfNull(rng);

        if (disciple.Realm == CultivationRealm.HoaThan)
        {
            return new BreakthroughResult(false, false, disciple.Realm, $"{disciple.Name} đã đạt đỉnh phong Hóa Thần!");
        }

        if (disciple.Qi < disciple.MaxQi)
        {
            return new BreakthroughResult(false, false, disciple.Realm,
                $"{disciple.Name} chưa đủ linh lực ({disciple.Qi}/{disciple.MaxQi}) để đột phá.");
        }

        int successChance = Math.Clamp(50 + (disciple.MentalStability - 50) + (disciple.IsMonsterTalent ? 15 : 0), 20, 95);
        int roll = rng.Next(1, 101);

        if (roll <= successChance)
        {
            disciple.Qi -= disciple.MaxQi;
            disciple.Realm = (CultivationRealm)((int)disciple.Realm + 1);
            disciple.BasePower += 45;
            disciple.MentalStability = Math.Clamp(disciple.MentalStability + 10, 0, 100);
            return new BreakthroughResult(
                true,
                false,
                disciple.Realm,
                $"{disciple.Name} đột phá thành công lên cảnh giới {disciple.Realm}! Chiến lực tăng mạnh.");
        }

        bool qiDeviation = disciple.MentalStability < 45;
        disciple.Qi = disciple.Qi / 2;
        disciple.MentalStability = Math.Clamp(disciple.MentalStability - (qiDeviation ? 25 : 10), 0, 100);
        if (qiDeviation)
        {
            disciple.BasePower = Math.Max(10, disciple.BasePower - 10);
        }

        return new BreakthroughResult(
            false,
            qiDeviation,
            disciple.Realm,
            qiDeviation
                ? $"{disciple.Name} tâm ma xâm nhập, tẩu hỏa nhập ma! Tổn thất linh lực và đạo tâm."
                : $"{disciple.Name} xung kích bình cảnh thất bại, linh lực tiêu hao một nửa.");
    }
}
