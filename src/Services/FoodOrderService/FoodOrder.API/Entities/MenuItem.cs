namespace FoodOrder.API.Entities;

public class MenuItem
{
    public const string DefaultCategory = "Món chính";

    public Guid Id { get; private set; } = Guid.NewGuid();
    public string Code { get; private set; } = string.Empty;
    public string Name { get; private set; } = string.Empty;
    public string Category { get; private set; } = DefaultCategory;
    public string? Description { get; private set; }
    public decimal Price { get; private set; }
    public bool IsAvailable { get; private set; } = true;

    private MenuItem() { }

    public MenuItem(
        string code,
        string name,
        decimal price,
        string? category = null,
        string? description = null)
    {
        if (string.IsNullOrWhiteSpace(code))
            throw new ArgumentException("Mã món không được để trống.");
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Tên món không được để trống.");
        if (price < 0)
            throw new ArgumentException("Giá món không được âm.");

        Code = code.Trim().ToUpperInvariant();
        Name = name.Trim();
        Price = price;
        Category = NormalizeCategory(category);
        Description = NormalizeDescription(description);
        IsAvailable = true;
    }

    public void Update(string name, decimal price, string? category = null, string? description = null)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Tên món không được để trống.");
        if (price < 0)
            throw new ArgumentException("Giá món không được âm.");

        Name = name.Trim();
        Price = price;
        if (category is not null)
        {
            Category = NormalizeCategory(category);
        }
        if (description is not null)
        {
            Description = NormalizeDescription(description);
        }
    }

    public void EnsureMetadata(string category, string? description)
    {
        if (string.IsNullOrWhiteSpace(Category) || Category == DefaultCategory)
        {
            Category = NormalizeCategory(category);
        }

        if (string.IsNullOrWhiteSpace(Description) && !string.IsNullOrWhiteSpace(description))
        {
            Description = NormalizeDescription(description);
        }
    }

    public void SetAvailability(bool isAvailable) => IsAvailable = isAvailable;

    private static string NormalizeCategory(string? category)
    {
        if (string.IsNullOrWhiteSpace(category)) return DefaultCategory;
        string trimmed = category.Trim();
        return trimmed.Length > 50 ? trimmed[..50] : trimmed;
    }

    private static string? NormalizeDescription(string? description)
    {
        if (string.IsNullOrWhiteSpace(description)) return null;
        string trimmed = description.Trim();
        return trimmed.Length > 300 ? trimmed[..300] : trimmed;
    }
}
