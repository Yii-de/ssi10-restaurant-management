using Microsoft.EntityFrameworkCore;
using RestaurantService.Api.Domain.Entities;

namespace RestaurantService.Api.Data;

public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<DiningArea> DiningAreas => Set<DiningArea>();
    public DbSet<RestaurantTable> RestaurantTables => Set<RestaurantTable>();
    public DbSet<Customer> Customers => Set<Customer>();
    public DbSet<Reservation> Reservations => Set<Reservation>();
    public DbSet<MenuCategory> MenuCategories => Set<MenuCategory>();
    public DbSet<Dish> Dishes => Set<Dish>();
    public DbSet<DishPrice> DishPrices => Set<DishPrice>();
    public DbSet<Order> Orders => Set<Order>();
    public DbSet<KitchenTicket> KitchenTickets => Set<KitchenTicket>();
    public DbSet<OrderLine> OrderLines => Set<OrderLine>();
    public DbSet<Discount> Discounts => Set<Discount>();
    public DbSet<Bill> Bills => Set<Bill>();
    public DbSet<Payment> Payments => Set<Payment>();
    public DbSet<StatusHistory> StatusHistories => Set<StatusHistory>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>().HasIndex(u => u.Username).IsUnique();
        modelBuilder.Entity<DiningArea>().HasIndex(a => a.Code).IsUnique();
        modelBuilder.Entity<RestaurantTable>().HasIndex(t => t.Code).IsUnique();
        modelBuilder.Entity<MenuCategory>().HasIndex(c => c.Code).IsUnique();
        modelBuilder.Entity<Dish>().HasIndex(d => d.Code).IsUnique();
        modelBuilder.Entity<Discount>().HasIndex(d => d.Code).IsUnique();
        modelBuilder.Entity<Bill>().HasIndex(b => b.BillCode).IsUnique();

        modelBuilder.Entity<Dish>().Property(d => d.CurrentPrice).HasPrecision(18, 2);
        modelBuilder.Entity<DishPrice>().Property(p => p.Price).HasPrecision(18, 2);
        modelBuilder.Entity<OrderLine>().Property(l => l.UnitPrice).HasPrecision(18, 2);
        modelBuilder.Entity<Discount>().Property(d => d.Value).HasPrecision(18, 2);
        modelBuilder.Entity<Discount>().Property(d => d.MinOrderAmount).HasPrecision(18, 2);
        modelBuilder.Entity<Discount>().Property(d => d.MaxDiscountAmount).HasPrecision(18, 2);

        modelBuilder.Entity<Bill>(b =>
        {
            b.Property(x => x.SubTotal).HasPrecision(18, 2);
            b.Property(x => x.DiscountAmount).HasPrecision(18, 2);
            b.Property(x => x.ServiceCharge).HasPrecision(18, 2);
            b.Property(x => x.TaxAmount).HasPrecision(18, 2);
            b.Property(x => x.GrandTotal).HasPrecision(18, 2);
        });

        modelBuilder.Entity<Payment>().Property(p => p.Amount).HasPrecision(18, 2);
    }
}
