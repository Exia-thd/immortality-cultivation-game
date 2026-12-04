using System.Globalization;
using System.IO;
using System.Windows.Media.Media3D;

namespace HuKhongTranPhap.Wpf.Rendering;

/// <summary>
/// Lightweight Wavefront .obj parser that normalizes vertices to a centered unit-scale MeshGeometry3D for WPF Viewport3D.
/// </summary>
public static class ObjMeshLoader
{
    public static MeshGeometry3D LoadNormalized(string objPath, double targetRadius = 1.6)
    {
        var rawVertices = new List<Point3D>();
        var indices = new List<int>();

        foreach (var rawLine in File.ReadLines(objPath))
        {
            string line = rawLine.Trim();
            if (line.Length == 0 || line[0] == '#') continue;

            if (line.StartsWith("v ", StringComparison.Ordinal))
            {
                var parts = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                if (parts.Length >= 4 &&
                    double.TryParse(parts[1], CultureInfo.InvariantCulture, out double x) &&
                    double.TryParse(parts[2], CultureInfo.InvariantCulture, out double y) &&
                    double.TryParse(parts[3], CultureInfo.InvariantCulture, out double z))
                {
                    rawVertices.Add(new Point3D(x, y, z));
                }
            }
            else if (line.StartsWith("f ", StringComparison.Ordinal))
            {
                var parts = line.Split(' ', StringSplitOptions.RemoveEmptyEntries);
                var faceIdx = new List<int>(parts.Length - 1);
                for (int i = 1; i < parts.Length; i++)
                {
                    string token = parts[i].Split('/')[0];
                    if (!int.TryParse(token, NumberStyles.Integer, CultureInfo.InvariantCulture, out int vIdx))
                        continue;

                    int resolved = vIdx > 0 ? vIdx - 1 : rawVertices.Count + vIdx;
                    if (resolved >= 0 && resolved < rawVertices.Count)
                    {
                        faceIdx.Add(resolved);
                    }
                }

                // Fan-triangulate polygons (triangles, quads, n-gons)
                for (int i = 1; i + 1 < faceIdx.Count; i++)
                {
                    indices.Add(faceIdx[0]);
                    indices.Add(faceIdx[i]);
                    indices.Add(faceIdx[i + 1]);
                }
            }
        }

        var mesh = new MeshGeometry3D();
        if (rawVertices.Count == 0 || indices.Count == 0)
        {
            return mesh;
        }

        double minX = rawVertices.Min(p => p.X), maxX = rawVertices.Max(p => p.X);
        double minY = rawVertices.Min(p => p.Y), maxY = rawVertices.Max(p => p.Y);
        double minZ = rawVertices.Min(p => p.Z), maxZ = rawVertices.Max(p => p.Z);

        double cx = (minX + maxX) * 0.5;
        double cy = (minY + maxY) * 0.5;
        double cz = (minZ + maxZ) * 0.5;

        double span = Math.Max(maxX - minX, Math.Max(maxY - minY, maxZ - minZ));
        double scale = span > 1e-6 ? (targetRadius * 2.0) / span : 1.0;

        foreach (var p in rawVertices)
        {
            mesh.Positions.Add(new Point3D(
                (p.X - cx) * scale,
                (p.Y - cy) * scale,
                (p.Z - cz) * scale));
        }

        foreach (int idx in indices)
        {
            mesh.TriangleIndices.Add(idx);
        }

        return mesh;
    }
}
