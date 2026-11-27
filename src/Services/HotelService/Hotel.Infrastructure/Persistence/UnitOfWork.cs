using Hotel.Domain.Entities;
using Hotel.Domain.Exceptions;
using Hotel.Domain.Interfaces;
using Hotel.Infrastructure.Persistence.Repositories;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Storage;

namespace Hotel.Infrastructure.Persistence
{
    public class UnitOfWork : IUnitOfWork
    {
        private readonly HotelDbContext _context;
        private IDbContextTransaction? _currentTransaction;
        private IBookingRepository? _bookings;
        private IRoomRepository? _rooms;
        private IGenericRepository<RoomType>? _roomTypes;
        private IUserRepository? _users;
        public UnitOfWork(HotelDbContext context)
        {
            _context = context;
        }
        public IGenericRepository<RoomType> RoomTypes => _roomTypes ??= new GenericRepository<RoomType>(_context);
        public IBookingRepository Bookings => _bookings ??= new BookingRepository(_context);
        public IRoomRepository Rooms => _rooms ??= new RoomRepository(_context);
        public IUserRepository Users => _users ??= new UserRepository(_context);

        public async Task<int> SaveChangesAsync(CancellationToken cancellationToken = default)
        {
            try
            {
                return await _context.SaveChangesAsync(cancellationToken);
            }
            catch (DbUpdateConcurrencyException ex)
            {
                throw new ConcurrencyException(
                    "Dữ liệu phòng hoặc đơn đặt phòng vừa được một nhân viên khác cập nhật trước đó. Vui lòng tải lại màn hình và thử lại.",
                    ex);
            }
        }
        public async Task BeginTransactionAsync(CancellationToken cancellationToken = default)
        {
            if (_currentTransaction != null)
            {
                return;
            }
            _currentTransaction = await _context.Database.BeginTransactionAsync(cancellationToken);
        }
        public async Task CommitTransactionAsync(CancellationToken cancellationToken = default)
        {
            try
            {
                // Gọi qua hàm SaveChangesAsync nội bộ ở trên để luôn bắt được DbUpdateConcurrencyException
                await SaveChangesAsync(cancellationToken);

                if (_currentTransaction is not null)
                {
                    await _currentTransaction.CommitAsync(cancellationToken);
                }
            }
            catch
            {
                await RollbackTransactionAsync(cancellationToken);
                throw;
            }
            finally
            {
                if (_currentTransaction is not null)
                {
                    await _currentTransaction.DisposeAsync();
                    _currentTransaction = null;
                }
            }
        }
        public async Task RollbackTransactionAsync(CancellationToken cancellationToken = default)
        {
            try
            {
                if (_currentTransaction is not null)
                {
                    await _currentTransaction.RollbackAsync(cancellationToken);
                }
            }
            finally
            {
                if (_currentTransaction is not null)
                {
                    await _currentTransaction.DisposeAsync();
                    _currentTransaction = null;
                }
            }
        }

        public void Dispose()
        {
            _currentTransaction?.Dispose();
            _context.Dispose();
            GC.SuppressFinalize(this);
        }


    }
}
