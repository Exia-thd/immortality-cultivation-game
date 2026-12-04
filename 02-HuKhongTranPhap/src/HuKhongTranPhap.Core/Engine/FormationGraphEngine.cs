using HuKhongTranPhap.Core.Models;

namespace HuKhongTranPhap.Core.Engine;

/// <summary>
/// Data-driven Node-Graph formation simulator with cycle protection and wave combat.
/// </summary>
public sealed class FormationGraphEngine
{
    private const int MaxHopDepth = 16;
    private int _nextNodeSeq = 1;
    private int _nextEdgeSeq = 1;

    public List<FormationNode> Nodes { get; } = [];
    public List<FormationEdge> Edges { get; } = [];

    public int WaveNumber { get; private set; } = 1;
    public int SpiritGold { get; private set; } = 80;
    public double BarrierHp { get; private set; } = 150;
    public double MaxBarrierHp { get; private set; } = 150;
    public WaveEnemy CurrentEnemy { get; private set; }
    public bool IsWaveActive { get; private set; }

    public FormationGraphEngine()
    {
        CurrentEnemy = CreateEnemyForWave(1);
        SeedStarterCircuit();
    }

    public void SeedStarterCircuit()
    {
        Nodes.Clear();
        Edges.Clear();
        _nextNodeSeq = 1;
        _nextEdgeSeq = 1;
        WaveNumber = 1;
        SpiritGold = 80;
        MaxBarrierHp = 150;
        BarrierHp = 150;
        IsWaveActive = false;
        CurrentEnemy = CreateEnemyForWave(1);

        var src = CreateNodeInternal(FormationNodeType.SpiritSource, 70, 170);
        var amp = CreateNodeInternal(FormationNodeType.Amplifier, 220, 170);
        var split = CreateNodeInternal(FormationNodeType.Splitter, 370, 170);
        var fire = CreateNodeInternal(FormationNodeType.FireballEmitter, 530, 95);
        var life = CreateNodeInternal(FormationNodeType.LifestealAnchor, 530, 245);

        TryConnect(src.Id, amp.Id);
        TryConnect(amp.Id, split.Id);
        TryConnect(split.Id, fire.Id);
        TryConnect(split.Id, life.Id);
    }

    public static int GetNodeCost(FormationNodeType type) => type switch
    {
        FormationNodeType.SpiritSource => 35,
        FormationNodeType.Amplifier => 30,
        FormationNodeType.Splitter => 35,
        FormationNodeType.FireballEmitter => 25,
        FormationNodeType.LifestealAnchor => 30,
        FormationNodeType.VoidResonator => 40,
        _ => 25
    };

    public (bool Success, FormationNode? Node, string Message) BuyAndPlaceNode(FormationNodeType type, double x, double y)
    {
        int cost = GetNodeCost(type);
        if (SpiritGold < cost)
        {
            return (false, null, $"Không đủ Linh Tinh ({SpiritGold}/{cost}).");
        }

        SpiritGold -= cost;
        var node = CreateNodeInternal(type, x, y);
        return (true, node, $"Đã đặt [{node.Name}] (-{cost} Linh Tinh).");
    }

    public (bool Success, string Message) UpgradeNode(string nodeId)
    {
        var node = Nodes.FirstOrDefault(n => n.Id == nodeId);
        if (node is null) return (false, "Không tìm thấy Node.");

        int upgradeCost = 20 * node.Level;
        if (SpiritGold < upgradeCost)
        {
            return (false, $"Cần {upgradeCost} Linh Tinh để nâng cấp {node.Name}.");
        }

        SpiritGold -= upgradeCost;
        node.Level++;
        return (true, $"Nâng cấp {node.Name} lên Cấp {node.Level}!");
    }

    public (bool Success, string Message) TryConnect(string fromId, string toId)
    {
        if (fromId == toId)
        {
            return (false, "Không thể nối Node vào chính nó.");
        }

        if (Nodes.All(n => n.Id != fromId) || Nodes.All(n => n.Id != toId))
        {
            return (false, "Node nguồn hoặc đích không tồn tại.");
        }

        if (Edges.Any(e => e.FromNodeId == fromId && e.ToNodeId == toId))
        {
            return (false, "Mạch nối này đã tồn tại.");
        }

        if (CreatesCycle(fromId, toId))
        {
            return (false, "Không thể tạo vòng lặp kín (chỉ hỗ trợ mạch có hướng DAG).");
        }

        Edges.Add(new FormationEdge($"e-{_nextEdgeSeq++}", fromId, toId));
        return (true, "Đã nối mạch linh lực!");
    }

    public void StartWave()
    {
        if (BarrierHp <= 0)
        {
            BarrierHp = MaxBarrierHp;
            WaveNumber = 1;
            CurrentEnemy = CreateEnemyForWave(1);
        }
        IsWaveActive = true;
    }

    public FormationTickResult StepSimulationTick()
    {
        var pulses = new List<PulsePacket>();
        var projectiles = new List<ProjectileShot>();
        var queue = new Queue<(FormationNode Node, double Energy, int Depth)>();

        foreach (var src in Nodes.Where(n => n.Type == FormationNodeType.SpiritSource))
        {
            double initialEnergy = src.BasePower * (1.0 + 0.35 * (src.Level - 1));
            queue.Enqueue((src, initialEnergy, 0));
        }

        while (queue.Count > 0)
        {
            var (node, energy, depth) = queue.Dequeue();
            if (depth >= MaxHopDepth) continue;

            double transformed = energy;
            switch (node.Type)
            {
                case FormationNodeType.Amplifier:
                    transformed = energy * (1.60 + 0.25 * (node.Level - 1));
                    break;
                case FormationNodeType.VoidResonator:
                    transformed = energy * (1.35 + 0.20 * (node.Level - 1)) + 8;
                    break;
                case FormationNodeType.FireballEmitter:
                    projectiles.Add(new ProjectileShot(
                        node.Id, node.X, node.Y,
                        Damage: Math.Round(energy * (2.2 + 0.3 * (node.Level - 1)), 1),
                        Healing: 0,
                        node.AccentHex));
                    break;
                case FormationNodeType.LifestealAnchor:
                    double dmg = Math.Round(energy * (1.2 + 0.25 * (node.Level - 1)), 1);
                    double heal = Math.Round(dmg * 0.22, 1);
                    projectiles.Add(new ProjectileShot(
                        node.Id, node.X, node.Y,
                        Damage: dmg,
                        Healing: heal,
                        node.AccentHex));
                    break;
            }

            var outgoing = Edges.Where(e => e.FromNodeId == node.Id).ToList();
            if (outgoing.Count == 0) continue;

            double branchFactor = node.Type == FormationNodeType.Splitter
                ? 0.78 + 0.08 * (node.Level - 1)
                : 1.0 / outgoing.Count;

            foreach (var edge in outgoing)
            {
                var target = Nodes.FirstOrDefault(n => n.Id == edge.ToNodeId);
                if (target is null) continue;

                double nextEnergy = transformed * branchFactor;
                pulses.Add(new PulsePacket(edge.Id, node.Id, target.Id, Math.Round(nextEnergy, 1), depth + 1));
                queue.Enqueue((target, nextEnergy, depth + 1));
            }
        }

        double totalDamage = Math.Round(projectiles.Sum(p => p.Damage), 1);
        double totalHeal = Math.Round(projectiles.Sum(p => p.Healing), 1);

        bool enemyDefeated = false;
        bool barrierBroken = false;

        if (IsWaveActive)
        {
            CurrentEnemy.CurrentHp = Math.Max(0, Math.Round(CurrentEnemy.CurrentHp - totalDamage, 1));
            BarrierHp = Math.Min(MaxBarrierHp, Math.Round(BarrierHp + totalHeal, 1));

            if (CurrentEnemy.CurrentHp <= 0)
            {
                enemyDefeated = true;
                int bounty = 35 + WaveNumber * 12;
                SpiritGold += bounty;
                WaveNumber++;
                CurrentEnemy = CreateEnemyForWave(WaveNumber);
                IsWaveActive = false;
            }
            else
            {
                BarrierHp = Math.Max(0, Math.Round(BarrierHp - CurrentEnemy.AttackPerTick, 1));
                if (BarrierHp <= 0)
                {
                    barrierBroken = true;
                    IsWaveActive = false;
                }
            }
        }

        string msg = enemyDefeated
            ? $"Tiêu diệt yêu thú! Sang Đợt {WaveNumber} (+Linh Tinh)."
            : barrierBroken
                ? "Kết giới vỡ nát! Hãy nâng cấp trận pháp và Khai Trận lại."
                : $"Trận pháp kích hoạt: {totalDamage:F1} Sát thương, +{totalHeal:F1} Hồi máu.";

        return new FormationTickResult(totalDamage, totalHeal, enemyDefeated, barrierBroken, pulses, projectiles, msg);
    }

    private FormationNode CreateNodeInternal(FormationNodeType type, double x, double y)
    {
        string label = type switch
        {
            FormationNodeType.SpiritSource => "Nguồn Linh Lực",
            FormationNodeType.Amplifier => "Khuếch Đại",
            FormationNodeType.Splitter => "Phân Tách",
            FormationNodeType.FireballEmitter => "Hỏa Cầu",
            FormationNodeType.LifestealAnchor => "Hút Máu",
            FormationNodeType.VoidResonator => "Hư Không Cộng Hưởng",
            _ => type.ToString()
        };

        var node = new FormationNode
        {
            Id = $"n-{_nextNodeSeq++}",
            Type = type,
            Name = label,
            X = x,
            Y = y,
            Cost = GetNodeCost(type),
            BasePower = type == FormationNodeType.SpiritSource ? 15 : 10
        };
        Nodes.Add(node);
        return node;
    }

    private bool CreatesCycle(string fromId, string toId)
    {
        var visited = new HashSet<string>();
        var stack = new Stack<string>();
        stack.Push(toId);

        while (stack.Count > 0)
        {
            var current = stack.Pop();
            if (current == fromId) return true;
            if (!visited.Add(current)) continue;

            foreach (var edge in Edges.Where(e => e.FromNodeId == current))
            {
                stack.Push(edge.ToNodeId);
            }
        }
        return false;
    }

    private static WaveEnemy CreateEnemyForWave(int wave) => new()
    {
        Name = wave % 3 == 0 ? $"Hư Không Ma Tướng (Đợt {wave})" : $"Ám Ảnh Yêu Thú (Đợt {wave})",
        MaxHp = Math.Round(110 * Math.Pow(1.42, wave - 1), 0),
        CurrentHp = Math.Round(110 * Math.Pow(1.42, wave - 1), 0),
        AttackPerTick = Math.Round(8 + wave * 3.5, 1)
    };
}
